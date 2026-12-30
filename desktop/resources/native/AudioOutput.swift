import Foundation
import CoreAudio
import AudioToolbox

private struct Output {
    let device: AudioDeviceID
    let uid: String
    let name: String
    let channels: Int
}

private func audioProperty(_ selector: AudioObjectPropertySelector,
                           _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> AudioObjectPropertyAddress {
    AudioObjectPropertyAddress(mSelector: selector, mScope: scope, mElement: kAudioObjectPropertyElementMain)
}

private func outputs() -> [Output] {
    let system = AudioObjectID(kAudioObjectSystemObject)
    var address = audioProperty(kAudioHardwarePropertyDevices)
    var size: UInt32 = 0
    guard AudioObjectGetPropertyDataSize(system, &address, 0, nil, &size) == noErr, size > 0 else { return [] }
    var ids = [AudioDeviceID](repeating: 0, count: Int(size) / 4)
    guard AudioObjectGetPropertyData(system, &address, 0, nil, &size, &ids) == noErr else { return [] }
    return ids.compactMap { id in
        func text(_ key: AudioObjectPropertySelector) -> String? {
            var keyAddress = audioProperty(key)
            var value: Unmanaged<CFString>?
            var length = UInt32(MemoryLayout.size(ofValue: value))
            guard AudioObjectGetPropertyData(id, &keyAddress, 0, nil, &length, &value) == noErr else { return nil }
            return value?.takeRetainedValue() as String?
        }
        var config = audioProperty(kAudioDevicePropertyStreamConfiguration, kAudioDevicePropertyScopeOutput)
        guard AudioObjectGetPropertyDataSize(id, &config, 0, nil, &size) == noErr, size > 0 else { return nil }
        let bytes = UnsafeMutableRawPointer.allocate(byteCount: Int(size), alignment: MemoryLayout<AudioBufferList>.alignment)
        defer { bytes.deallocate() }
        guard AudioObjectGetPropertyData(id, &config, 0, nil, &size, bytes) == noErr else { return nil }
        let buffers = UnsafeMutableAudioBufferListPointer(bytes.assumingMemoryBound(to: AudioBufferList.self))
        let count = buffers.reduce(0) { $0 + Int($1.mNumberChannels) }
        guard count >= 2, count <= 128, let uid = text(kAudioDevicePropertyDeviceUID) else { return nil }
        return Output(device: id, uid: uid, name: text(kAudioObjectPropertyName) ?? uid, channels: count)
    }
}

// The Go bridge serializes enumeration and copies the UTF-8 result before returning.
private var deviceJSON: UnsafeMutablePointer<CChar>?
@_cdecl("ds_output_devices")
public func outputDevices() -> UnsafeMutablePointer<CChar>? {
    var address = audioProperty(kAudioHardwarePropertyDefaultOutputDevice)
    var current = AudioDeviceID(0)
    var size = UInt32(MemoryLayout<AudioDeviceID>.size)
    _ = AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &size, &current)
    let list = outputs().map {
        ["id": $0.uid, "name": $0.name, "channels": $0.channels, "system": $0.device == current] as [String: Any]
    }
    let data = try? JSONSerialization.data(withJSONObject: list)
    free(deviceJSON)
    deviceJSON = strdup(data.flatMap { String(data: $0, encoding: .utf8) } ?? "[]")
    return deviceJSON
}

private final class DeviceQueue {
    var queue: AudioQueueRef?
    let output: Output
    let pair: Int
    private var buffers = [AudioQueueBufferRef]()
    private let lock = NSLock()
    private var started = false
    private var primed = false

    init?(_ device: Output, _ first: Int, _ rate: Int32) {
        output = device
        pair = first
        let stride = UInt32(device.channels * 4)
        var format = AudioStreamBasicDescription(mSampleRate: Double(rate), mFormatID: kAudioFormatLinearPCM,
            mFormatFlags: kAudioFormatFlagsNativeFloatPacked, mBytesPerPacket: stride, mFramesPerPacket: 1,
            mBytesPerFrame: stride, mChannelsPerFrame: UInt32(device.channels), mBitsPerChannel: 32, mReserved: 0)
        let context = Unmanaged.passUnretained(self).toOpaque()
        guard AudioQueueNewOutput(&format, { ptr, _, buffer in
            let sink = Unmanaged<DeviceQueue>.fromOpaque(ptr!).takeUnretainedValue()
            sink.lock.lock()
            sink.buffers.append(buffer)
            sink.lock.unlock()
        }, context, nil, nil, 0, &queue) == noErr, let q = queue else { return nil }
        let uid = device.uid as CFString
        let result = withUnsafePointer(to: uid) { AudioQueueSetProperty(q, kAudioQueueProperty_CurrentDevice, $0, UInt32(MemoryLayout<CFString>.size)) }
        guard result == noErr else { return nil }
        for _ in 0..<6 {
            var buffer: AudioQueueBufferRef?
            guard AudioQueueAllocateBuffer(q, stride * 4096, &buffer) == noErr, let b = buffer else { return nil }
            buffers.append(b)
        }
    }
    func write(_ pcm: UnsafePointer<Float>, _ frames: Int) -> Bool {
        guard let q = queue, frames <= 4096 else { return false }
        var address = audioProperty(kAudioDevicePropertyDeviceIsAlive)
        var size: UInt32 = 4, alive: UInt32 = 0
        guard AudioObjectGetPropertyData(output.device, &address, 0, nil, &size, &alive) == noErr, alive != 0 else { return false }
        lock.lock()
        let available = buffers.popLast()
        lock.unlock()
        guard let b = available else { return false }
        let count = frames * output.channels
        let dst = b.pointee.mAudioData.assumingMemoryBound(to: Float.self)
        if output.channels == 2 {
            dst.update(from: pcm, count: count)
        } else {
            memset(dst, 0, count * 4)
            for i in 0..<frames {
                dst[i * output.channels + pair] = pcm[i * 2]
                dst[i * output.channels + pair + 1] = pcm[i * 2 + 1]
            }
        }
        b.pointee.mAudioDataByteSize = UInt32(count * 4)
        guard AudioQueueEnqueueBuffer(q, b, 0, nil) == noErr else { return false }
        // Allow one block of scheduling jitter in the WebView.
        if !primed { primed = true; return true }
        if !started {
            guard AudioQueueStart(q, nil) == noErr else { return false }
            started = true
        }
        return true
    }
    func stop() {
        if let q = queue {
            AudioQueueDispose(q, true)
            queue = nil
        }
    }
    deinit { stop() }
}

private var deviceQueue: DeviceQueue?
@_cdecl("ds_output_close")
public func closeDevice() {
    deviceQueue?.stop()
    deviceQueue = nil
}
@_cdecl("ds_output_open")
public func openDevice(_ key: UnsafePointer<CChar>, _ pair: Int32, _ rate: Int32) -> Int32 {
    closeDevice()
    guard let device = outputs().first(where: { $0.uid == String(cString: key) }),
          pair >= 0, Int(pair) + 2 <= device.channels else { return 0 }
    deviceQueue = DeviceQueue(device, Int(pair), rate)
    return deviceQueue == nil ? 0 : 1
}
@_cdecl("ds_output_write")
public func writeDevice(_ pcm: UnsafePointer<Float>, _ frames: Int32) -> Int32 {
    return deviceQueue?.write(pcm, Int(frames)) == true ? 1 : 0
}
