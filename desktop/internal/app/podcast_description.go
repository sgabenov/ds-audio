package app

import (
	"encoding/xml"
	"errors"
	"io"
	"net"
	"net/http"
	"net/netip"
	"strings"
	"syscall"
	"time"

	"golang.org/x/net/html"
)

// Feed descriptions often contain HTML in CDATA. Return plain text only.
func podcastText(raw string) string {
	if raw == "" {
		return ""
	}
	z := html.NewTokenizer(strings.NewReader(raw))
	var text strings.Builder
tokens:
	for text.Len() < 16384 {
		token := z.Next()
		switch token {
		case html.ErrorToken:
			break tokens
		case html.StartTagToken, html.EndTagToken, html.SelfClosingTagToken:
			tag, _ := z.TagName()
			switch strings.ToLower(string(tag)) {
			case "script", "style":
				if token == html.StartTagToken {
					z.Next()
				}
			case "p", "br", "div", "li":
				text.WriteByte(' ')
			}
		case html.TextToken:
			text.Write(z.Text())
		}
	}
	plain := strings.Join(strings.Fields(text.String()), " ")
	if len(plain) > 16384 {
		runes := []rune(plain)
		if len(runes) > 16384 {
			return string(runes[:16384]) + "…"
		}
	}
	return plain
}

// Search results are third-party URLs fetched without a user opening a feed.
// Check the actual address on every connection, including after redirects.
func checkDescriptionAddress(_, address string, _ syscall.RawConn) error {
	addr, err := netip.ParseAddrPort(address)
	if err == nil {
		ip := addr.Addr().Unmap()
		if (addr.Port() == 443 || addr.Port() == 80) && ip.IsGlobalUnicast() && !ip.IsPrivate() && !netip.MustParsePrefix("100.64.0.0/10").Contains(ip) {
			return nil
		}
	}
	return errors.New("invalid public podcast address")
}

var descriptionClient = &http.Client{
	Timeout:   7 * time.Second,
	Transport: &http.Transport{DialContext: (&net.Dialer{Control: checkDescriptionAddress}).DialContext, MaxConnsPerHost: 3, IdleConnTimeout: 30 * time.Second},
	CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) >= 5 || !validPodcastURL(req.URL.String()) {
			return errors.New("invalid podcast redirect")
		}
		return nil
	},
}

// PodcastDescription reads just the channel header for a visible search result.
func (s *Service) PodcastDescription(address string) string {
	if !validPodcastURL(address) {
		return ""
	}
	resp, err := descriptionClient.Get(address)
	if err != nil {
		return ""
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return ""
	}
	return channelDescription(io.LimitReader(resp.Body, 256<<10))
}

func channelDescription(body io.Reader) string {
	d := xml.NewDecoder(body)
	depth := 0
	for {
		token, err := d.Token()
		if err != nil {
			return ""
		}
		switch v := token.(type) {
		case xml.StartElement:
			if depth == 1 && v.Name.Local != "channel" {
				return ""
			}
			if depth == 2 {
				switch v.Name.Local {
				case "item":
					return ""
				case "description", "summary":
					var raw string
					if d.DecodeElement(&raw, &v) != nil {
						return ""
					}
					if text := podcastText(raw); text != "" {
						return text
					}
					continue
				}
			}
			depth++
		case xml.EndElement:
			depth--
		}
	}
}
