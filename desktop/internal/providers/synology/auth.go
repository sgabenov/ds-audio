package synology

import (
	"encoding/json"
	"errors"
	"net/url"
	"strings"

	"github.com/zalando/go-keyring"

	"github.com/sgabenov/ds-audio/desktop/internal/library"
	"github.com/sgabenov/ds-audio/desktop/internal/providers/jsonvalue"
)

const dsmDeviceService = "me.stanito.DSAudio.desktop.dsm-device"
const dsmDeviceName = "DS Audio Desktop"

var ErrOTP = errors.New("Synology verification code required")

// Stored only in the system keyring. Never export the device token in a profile.
type dsmDevice struct {
	Host, User, Path, ID string
	Port                 int
}

func deviceFor(p library.Profile, id string) dsmDevice {
	return dsmDevice{strings.ToLower(p.Host), p.Username, p.BasePath, id, p.Port}
}

// Login returns a SID only after optional device registration has succeeded.
func Login(p library.Profile, password, otp string, remember bool, entry func(url.Values) (map[string]any, error), logout func(string)) (string, error) {
	secure := p.Scheme == "https" && !p.IgnoreInvalidCertificate
	otp = strings.TrimSpace(otp)
	form := url.Values{"api": {"SYNO.API.Auth"}, "method": {"Login"}, "version": {"6"}, "account": {p.Username}, "passwd": {password}, "session": {"AudioStation"}, "format": {"sid"}}
	if otp != "" {
		form.Set("otp_code", otp)
		if remember {
			if !secure {
				return "", errors.New("Remembering this device requires HTTPS with a trusted certificate")
			}
			form.Set("enable_device_token", "yes")
			form.Set("device_name", dsmDeviceName)
		}
	} else if secure {
		if raw, err := keyring.Get(dsmDeviceService, p.ID); err == nil {
			var device dsmDevice
			if json.Unmarshal([]byte(raw), &device) == nil && device.ID != "" && device == deviceFor(p, device.ID) {
				form.Set("device_name", dsmDeviceName)
				form.Set("device_id", device.ID)
			}
		}
	}
	result, err := entry(form)
	if err != nil {
		return "", err
	}
	data := jsonvalue.Object(result["data"])
	sid, _ := data["sid"].(string)
	if !jsonvalue.Bool(result["success"]) || sid == "" {
		switch int(jsonvalue.Number(jsonvalue.Object(result["error"])["code"])) {
		case 403:
			return "", ErrOTP
		case 404:
			if otp == "" {
				return "", ErrOTP
			}
			return "", errors.New("Invalid verification code. Enter a fresh code from your authenticator.")
		}
		return "", errors.New("Audio Station login failed; check account, permissions and OTP")
	}
	if otp != "" && remember {
		did, _ := data["did"].(string)
		if did == "" {
			logout(sid)
			return "", errors.New("DSM did not issue a device token. Try again without remembering this device.")
		}
		raw, err := json.Marshal(deviceFor(p, did))
		if err != nil || keyring.Set(dsmDeviceService, p.ID, string(raw)) != nil {
			logout(sid)
			return "", errors.New("Cannot save the DSM device token. Try again without remembering this device.")
		}
	} else if otp != "" {
		_ = keyring.Delete(dsmDeviceService, p.ID)
	}
	return sid, nil
}

func ForgetDevice(id string) { _ = keyring.Delete(dsmDeviceService, id) }
