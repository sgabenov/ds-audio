package synology

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/sgabenov/ds-audio/desktop/internal/providers/jsonvalue"
)

// ResolveQuickConnect 解析用户明确填写的 QuickConnect ID，优先使用 HTTPS。
func ResolveQuickConnect(id string) (string, error) {
	if strings.TrimSpace(id) == "" {
		return "", errors.New("QuickConnect ID is required")
	}
	endpoints := []string{"global.quickconnect.to", "cnc.quickconnect.cn", "euc.quickconnect.eu"}
	client := &http.Client{Timeout: 15 * time.Second}
	for _, endpoint := range endpoints {
		data, _ := json.Marshal(map[string]any{"command": "get_server_info", "id": "dsm_portal_https", "serverID": id, "version": 1, "stop_when_error": false, "stop_when_success": false})
		resp, err := client.Post("https://"+endpoint+"/Serv.php", "application/json", bytes.NewReader(data))
		if err != nil {
			continue
		}
		var result map[string]any
		err = json.NewDecoder(io.LimitReader(resp.Body, 2<<20)).Decode(&result)
		resp.Body.Close()
		if err != nil || jsonvalue.Number(result["errno"]) != 0 {
			continue
		}
		server := jsonvalue.Object(result["server"])
		service := jsonvalue.Object(result["service"])
		port := int(jsonvalue.Number(service["ext_port"]))
		if port == 0 {
			port = 5001
		}
		host := jsonvalue.String(server["fqdn"])
		if host == "" {
			host = jsonvalue.String(jsonvalue.Object(server["external"])["ip"])
		}
		if host != "" {
			return "https://" + host + ":" + strconv.Itoa(port), nil
		}
	}
	return "", errors.New("QuickConnect could not resolve a direct address; enter a NAS or DDNS address")
}
