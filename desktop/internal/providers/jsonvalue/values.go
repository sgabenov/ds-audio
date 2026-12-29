package jsonvalue

import (
	"fmt"
	"strconv"
)

// Object 安全读取可选 JSON 对象。
func Object(v any) map[string]any {
	m, _ := v.(map[string]any)
	if m == nil {
		return map[string]any{}
	}
	return m
}

// Array 安全读取可选 JSON 数组。
func Array(v any) []any { a, _ := v.([]any); return a }

// String 将服务器返回的字符串或数值标识符转换为字符串。
func String(v any) string {
	if v == nil {
		return ""
	}
	return fmt.Sprint(v)
}

// Number 读取 JSON 数值，并兼容服务器返回的数值字符串。
func Number(v any) float64 {
	switch n := v.(type) {
	case float64:
		return n
	case string:
		f, _ := strconv.ParseFloat(n, 64)
		return f
	}
	return 0
}

// Bool 安全读取 JSON 布尔值。
func Bool(v any) bool { b, _ := v.(bool); return b }
