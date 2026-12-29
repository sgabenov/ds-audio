import AppKit
import WebKit

// The web interface supplies only the visible labels and opaque command IDs.
// Both toolbars dispatch to the same handlers in station-window.ts.
private struct ToolbarState: Decodable {
    struct Action: Decodable {
        let id: Int
        let label: String
        let checked: Bool
        let action: String?
    }
    let brand: String
    let sidebar, preferences, details: Action
    let source, connection, status: String
    let settings: [Action]
    let searchRight: CGFloat
    let appearance: String
    let blocked: Bool
}

private typealias Command = @convention(c) (Int32) -> Void

// Keep the entire click target inside the Search edge, with the symbol
// aligned to its trailing side instead of centred in the extra hit area.
private final class SidebarCell: NSButtonCell {
    override func drawImage(_ image: NSImage, withFrame frame: NSRect, in controlView: NSView) {
        let inset = (controlView.bounds.width - 15) / 2
        super.drawImage(image, withFrame: frame.offsetBy(dx: inset, dy: 0), in: controlView)
    }
}

// Draw behind both the server label and the gear without changing the
// button cell, symbol, or hit area as the pointer crosses their bounds.
private final class ToolbarButton: NSButton {
    private var hovered = false {
        didSet { if hovered != oldValue { needsDisplay = true } }
    }

    override init(frame: NSRect) {
        super.init(frame: frame)
        addTrackingArea(NSTrackingArea(rect: .zero,
            options: [.mouseEnteredAndExited, .activeInActiveApp, .inVisibleRect],
            owner: self, userInfo: nil))
    }

    required init?(coder: NSCoder) { nil }

    override func mouseEntered(with event: NSEvent) { hovered = true }
    override func mouseExited(with event: NSEvent) { hovered = false }

    override func mouseDown(with event: NSEvent) {
        super.mouseDown(with: event)
        // NSMenu tracks the pointer itself and can consume the exit event.
        guard let window else { hovered = false; return }
        hovered = bounds.contains(convert(window.mouseLocationOutsideOfEventStream, from: nil))
    }

    override func draw(_ dirtyRect: NSRect) {
        if isEnabled && hovered {
            NSColor.labelColor.withAlphaComponent(0.09).setFill()
            let area = convert(alignmentRect(forFrame: frame), from: superview)
            NSBezierPath(roundedRect: area, xRadius: 6, yRadius: 6).fill()
        }
        super.draw(dirtyRect)
    }

    override func hitTest(_ point: NSPoint) -> NSView? {
        super.hitTest(point) == nil ? nil : self
    }
}

private final class BrandView: NSView {
    private let icon = NSImageView()
    let title = NSTextField(labelWithString: "")
    let sidebar = NSButton()
    var searchRight: CGFloat = 0 { didSet { needsLayout = true } }

    override init(frame: NSRect) {
        super.init(frame: frame)
        icon.image = NSApp.applicationIconImage
        icon.imageScaling = .scaleProportionallyUpOrDown
        icon.setAccessibilityElement(false)
        title.font = .systemFont(ofSize: 15, weight: .semibold)
        title.lineBreakMode = .byTruncatingTail
        sidebar.cell = SidebarCell()
        sidebar.title = ""
        sidebar.imagePosition = .imageOnly
        sidebar.image = NSImage(systemSymbolName: "sidebar.left", accessibilityDescription: nil)
        sidebar.isBordered = false
        addSubview(icon)
        addSubview(title)
        addSubview(sidebar)
    }

    required init?(coder: NSCoder) { nil }

    override func hitTest(_ point: NSPoint) -> NSView? {
        sidebar.hitTest(convert(point, from: superview))
    }

    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        // Revealing the traffic lights can move a toolbar ancestor without
        // resizing this item. Invalidate layout on those moves as well.
        let center = NotificationCenter.default
        center.removeObserver(self, name: NSView.frameDidChangeNotification, object: nil)
        guard window != nil else { return }
        var ancestor: NSView? = self
        while let view = ancestor {
            center.addObserver(self, selector: #selector(toolbarMoved(_:)),
                               name: NSView.frameDidChangeNotification, object: view)
            ancestor = view.superview
        }
        needsLayout = true
    }

    @objc private func toolbarMoved(_ note: Notification) {
        needsLayout = true
    }

    override func layout() {
        super.layout()
        let start = convert(.zero as NSPoint, to: nil).x
        // The app icon has 2.5 pt of transparent padding. Home starts at 20.5 pt.
        let left = max(0, 18 - start)
        let toggleWidth: CGFloat = 26
        let gap: CGFloat = 8
        let labelWidth = title.intrinsicContentSize.width.rounded(.up)
        let labelX = left + 31
        let toggleX = searchRight - start - toggleWidth
        let height = title.intrinsicContentSize.height
        let iconSize: CGFloat = 28
        let iconY = (bounds.midY - iconSize / 2).rounded()
        icon.frame = NSRect(x: left, y: iconY, width: iconSize, height: iconSize)
        let textRect = NSRect(x: labelX, y: ((bounds.height - height) / 2).rounded(),
                              width: max(0, min(labelWidth, toggleX - gap - labelX)), height: height)
        title.frame = title.frame(forAlignmentRect: textRect)
        sidebar.frame = NSRect(x: toggleX, y: 0, width: toggleWidth, height: bounds.height)
    }
}

// mygo assumes that a hidden title bar has an empty toolbar and explicitly
// opts it into auto-hide. Keep AppKit's proposed presentation options instead,
// forwarding all other window events (including close-to-tray) to mygo.
private final class ToolbarWindowDelegate: NSObject, NSWindowDelegate {
    let original: NSWindowDelegate?
    init(_ delegate: NSWindowDelegate?) { original = delegate }

    func window(_ window: NSWindow, willUseFullScreenPresentationOptions options: NSApplication.PresentationOptions) -> NSApplication.PresentationOptions {
        options.subtracting(.autoHideToolbar)
    }

    override func responds(to selector: Selector!) -> Bool {
        super.responds(to: selector) || original?.responds(to: selector) == true
    }

    override func forwardingTarget(for selector: Selector!) -> Any? { original }
}

private final class StationToolbar: NSObject, NSToolbarDelegate {
    private let delegate: ToolbarWindowDelegate
    private let bar = NSToolbar(identifier: "DSAudio.AudioStation")
    private let leading = BrandView(frame: NSRect(x: 0, y: 0, width: 236, height: 28))
    private let preferences = ToolbarButton(frame: .zero)
    private let source = NSTextField(labelWithString: "")
    private let badge = NSImageView()
    private let details = ToolbarButton(frame: .zero)
    private lazy var labelWidth = source.widthAnchor.constraint(equalToConstant: 0)
    private let tools = NSStackView()
    private let command: Command
    private weak var web: WKWebView?
    private let originalStyle: NSWindow.ToolbarStyle
    private let originalAppearance: NSAppearance?
    private let originalTransparency: Bool
    private let constraints: [NSLayoutConstraint]
    private var model: ToolbarState
    private let leftID = NSToolbarItem.Identifier("DSAudio.brand")
    private let rightID = NSToolbarItem.Identifier("DSAudio.account")

    init?(window: NSWindow, state: ToolbarState, command: @escaping Command) {
        guard let content = window.contentView,
              let web = content.subviews.compactMap({ $0 as? WKWebView }).first,
              let guide = window.contentLayoutGuide as? NSLayoutGuide else { return nil }
        delegate = ToolbarWindowDelegate(window.delegate)
        self.web = web
        self.command = command
        model = state
        originalStyle = window.toolbarStyle
        originalAppearance = window.appearance
        originalTransparency = window.titlebarAppearsTransparent
        // AppKit maintains this guide during native full-screen transitions.
        constraints = [
            web.topAnchor.constraint(equalTo: guide.topAnchor),
            web.bottomAnchor.constraint(equalTo: content.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: content.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: content.trailingAnchor)
        ]
        super.init()
        tools.orientation = .horizontal
        tools.alignment = .centerY
        tools.spacing = 9
        tools.edgeInsets = NSEdgeInsets(top: 0, left: 2, bottom: 0, right: 18)
        func divider() -> NSBox {
            let line = NSBox()
            line.boxType = .separator
            line.widthAnchor.constraint(equalToConstant: 1).isActive = true
            line.heightAnchor.constraint(equalToConstant: 17).isActive = true
            return line
        }
        preferences.isBordered = false
        preferences.heightAnchor.constraint(equalToConstant: 28).isActive = true
        preferences.widthAnchor.constraint(equalToConstant: 26).isActive = true
        preferences.imagePosition = .imageOnly
        preferences.image = NSImage(systemSymbolName: "gearshape", accessibilityDescription: nil)
        source.font = .systemFont(ofSize: 13, weight: .semibold)
        source.lineBreakMode = .byTruncatingTail
        source.maximumNumberOfLines = 1
        source.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        badge.imageScaling = .scaleProportionallyDown
        details.title = ""
        details.isBordered = false
        details.isTransparent = true
        for view in [badge, source] as [NSView] {
            details.addSubview(view)
            view.translatesAutoresizingMaskIntoConstraints = false
            view.centerYAnchor.constraint(equalTo: details.centerYAnchor).isActive = true
        }
        NSLayoutConstraint.activate([
            details.heightAnchor.constraint(equalToConstant: 28),
            badge.leadingAnchor.constraint(equalTo: details.leadingAnchor, constant: 6),
            source.leadingAnchor.constraint(equalTo: badge.trailingAnchor, constant: 9),
            source.trailingAnchor.constraint(equalTo: details.trailingAnchor, constant: -6),
            badge.widthAnchor.constraint(equalToConstant: 20),
            badge.heightAnchor.constraint(equalToConstant: 20),
            labelWidth
        ])
        for view in [details, divider(), preferences] as [NSView] {
            tools.addArrangedSubview(view)
        }
        tools.setCustomSpacing(3, after: details)
        apply(state, to: window)
        bar.delegate = self
        bar.displayMode = .iconOnly
        bar.allowsUserCustomization = false
        window.titlebarAppearsTransparent = false
        window.delegate = delegate
        window.toolbarStyle = .unifiedCompact
        window.toolbar = bar
        web.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate(constraints)
    }

    func detach(from window: NSWindow) {
        NSLayoutConstraint.deactivate(constraints)
        web?.translatesAutoresizingMaskIntoConstraints = true
        if window.delegate === delegate { window.delegate = delegate.original }
        window.toolbar = nil
        window.toolbarStyle = originalStyle
        window.appearance = originalAppearance
        window.titlebarAppearsTransparent = originalTransparency
        if let content = window.contentView { web?.frame = content.bounds }
    }

    private func sourceBadge(_ status: String) -> NSImage? {
        if status.isEmpty {
            return NSImage(systemSymbolName: "server.rack", accessibilityDescription: nil)?
                .withSymbolConfiguration(.init(pointSize: 15, weight: .regular))
        }
        return NSImage(size: NSSize(width: 20, height: 20), flipped: false) { _ in
            let symbol = NSImage(systemSymbolName: "server.rack", accessibilityDescription: nil)
            symbol?.draw(in: NSRect(x: 0, y: 2, width: 17, height: 16))
            let dot = NSRect(x: 12, y: 0, width: 8, height: 8)
            NSColor.windowBackgroundColor.setFill()
            NSBezierPath(ovalIn: dot.insetBy(dx: -1, dy: -1)).fill()
            let tint: NSColor = status == "online" ? .systemGreen : status == "offline" ? .systemRed : .systemOrange
            tint.setFill()
            NSBezierPath(ovalIn: dot).fill()
            if status == "offline" {
                NSColor.white.setFill()
                NSRect(x: 13.5, y: 3.25, width: 5, height: 1.5).fill()
            }
            return true
        }
    }

    func apply(_ state: ToolbarState, to window: NSWindow) {
        model = state
        switch state.appearance {
        case "dark": window.appearance = NSAppearance(named: .darkAqua)
        case "light": window.appearance = NSAppearance(named: .aqua)
        default: window.appearance = originalAppearance
        }
        leading.title.stringValue = state.brand
        leading.searchRight = state.searchRight
        leading.sidebar.contentTintColor = state.sidebar.checked ? nil : .controlAccentColor
        badge.image = sourceBadge(state.connection)
        badge.contentTintColor = state.connection.isEmpty ? .secondaryLabelColor : nil
        badge.setAccessibilityElement(false)
        source.stringValue = state.source
        labelWidth.constant = min(190, ceil(source.intrinsicContentSize.width) + 2)
        for (button, item) in [(leading.sidebar, state.sidebar), (details, state.details),
                               (preferences, state.preferences)] {
            button.setAccessibilityLabel(item.label)
            button.toolTip = item.label
            button.isEnabled = !state.blocked
            button.tag = item.id
            button.target = self
            button.action = #selector(performAction(_:))
        }
        let summary = [state.source, state.status].filter { !$0.isEmpty }.joined(separator: " · ")
        details.setAccessibilityLabel(summary)
        details.toolTip = summary
    }

    @objc private func performAction(_ sender: NSButton) {
        if sender === details, !model.details.checked, let toolbarWindow = badge.window {
            // The full-screen toolbar can be hosted in a separate AppKit window.
            // Send only the distance from the trailing edge, in logical points.
            let center = badge.convert(badge.bounds, to: nil).midX
            let inset = toolbarWindow.frame.width - center
            web?.evaluateJavaScript("document.documentElement.style.setProperty('--connection-anchor', '\(inset)px')")
        }
        guard sender === preferences else { command(Int32(sender.tag)); return }
        if model.details.checked { command(Int32(model.details.id)) }
        let menu = makeMenu(model.settings)
        menu.popUp(positioning: nil, at: NSPoint(x: 0, y: sender.isFlipped ? sender.bounds.maxY : 0), in: sender)
    }

    private func makeMenu(_ entries: [ToolbarState.Action]) -> NSMenu {
        let menu = NSMenu()
        menu.showsStateColumn = false
        for entry in entries {
            if entry.id < 0 { menu.addItem(.separator()); continue }
            let key = entry.action == "show-settings" ? "," : ""
            let item = menu.addItem(withTitle: entry.label, action: nil, keyEquivalent: key)
            item.action = #selector(selected(_:))
            item.tag = entry.id
            item.target = self
        }
        return menu
    }

    @objc private func selected(_ item: NSMenuItem) { command(Int32(item.tag)) }

    func toolbarDefaultItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] {
        [leftID, .flexibleSpace, rightID]
    }

    func toolbarAllowedItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] {
        toolbarDefaultItemIdentifiers(toolbar)
    }

    func toolbar(_ toolbar: NSToolbar, itemForItemIdentifier id: NSToolbarItem.Identifier,
                 willBeInsertedIntoToolbar flag: Bool) -> NSToolbarItem? {
        let item = NSToolbarItem(itemIdentifier: id)
        item.autovalidates = false
        item.isBordered = false
        item.view = id == leftID ? leading : tools
        item.label = id == leftID ? model.brand : model.preferences.label
        return item
    }
}

// WebKit supplies its own cursor over the full content area. Register the
// inside edge last, without intercepting clicks or AppKit's resize gestures.
private final class ResizeCursors: NSView {
    override func hitTest(_ point: NSPoint) -> NSView? { nil }

    override func resetCursorRects() {
        super.resetCursorRects()
        guard let window, window.styleMask.contains(.resizable),
              !window.styleMask.contains(.fullScreen), !miniButtonsHidden else { return }
        let edge: CGFloat = 4
        let corner: CGFloat = 10
        let w = bounds.width, h = bounds.height
        guard w > 2 * corner, h > 2 * corner else { return }
        let horizontal = [NSRect(x: corner, y: 0, width: w - 2 * corner, height: edge),
                          NSRect(x: corner, y: h - edge, width: w - 2 * corner, height: edge)]
        let vertical = [NSRect(x: 0, y: corner, width: edge, height: h - 2 * corner),
                        NSRect(x: w - edge, y: corner, width: edge, height: h - 2 * corner)]
        if #available(macOS 15, *) {
            let positions: [NSCursor.FrameResizePosition] = [
                .bottom, .top, .left, .right, .bottomLeft, .bottomRight, .topLeft, .topRight
            ]
            let corners = [0, h - corner].flatMap { y in
                [0, w - corner].map { x in NSRect(x: x, y: y, width: corner, height: corner) }
            }
            for (rect, position) in zip(horizontal + vertical + corners, positions) {
                addCursorRect(rect, cursor: .frameResize(position: position, directions: .all))
            }
        } else {
            for rect in horizontal { addCursorRect(rect, cursor: .resizeUpDown) }
            for rect in vertical { addCursorRect(rect, cursor: .resizeLeftRight) }
        }
    }
}

private weak var resizeCursors: ResizeCursors?

private var station: StationToolbar?
private var miniButtonsHidden = false

@_cdecl("dsaudio_station_toolbar")
public func stationToolbar(_ handle: UnsafeRawPointer, _ json: UnsafePointer<CChar>,
                           _ send: @escaping @convention(c) (Int32) -> Void) -> Int32 {
    let window = Unmanaged<NSWindow>.fromOpaque(handle).takeUnretainedValue()
    let mini = String(cString: json) == "mini"
    if mini || json.pointee == 0 {
        station?.detach(from: window)
        station = nil
    }
    if mini || miniButtonsHidden {
        for type in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton] {
            window.standardWindowButton(type)?.isHidden = mini
        }
        miniButtonsHidden = mini
    }
    if let content = window.contentView, resizeCursors?.superview !== content {
        let edges = ResizeCursors(frame: content.bounds)
        edges.autoresizingMask = [.width, .height]
        content.addSubview(edges, positioned: .above, relativeTo: nil)
        resizeCursors = edges
    }
    if mini || json.pointee == 0 { return 0 }
    guard let state = try? JSONDecoder().decode(ToolbarState.self, from: Data(bytes: json, count: strlen(json))) else { return 0 }
    if let station { station.apply(state, to: window) }
    else { station = StationToolbar(window: window, state: state, command: send) }
    return station == nil ? 0 : 1
}
