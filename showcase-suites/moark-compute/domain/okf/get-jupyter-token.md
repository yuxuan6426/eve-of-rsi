---
{"type": "method", "title": "获取实例 Jupyter Token"}
---

# 获取实例 Jupyter Token

GET /compute/instances/jupyter-token

仅在需要 Jupyter 时读取。禁止输出令牌或带令牌链接。普通作业走 SSH。

~~~json
{
  "query": {
    "ids": {
      "required": true,
      "schema": {
        "type": "string"
      }
    }
  },
  "body": {},
  "response": {
    "type": "array",
    "items": {
      "type": "object",
      "properties": {
        "id": {
          "type": "string"
        },
        "success": {
          "type": "boolean"
        },
        "data": {
          "type": "string"
        },
        "error": {
          "type": "string"
        }
      }
    }
  }
}
~~~

[官方定义](https://api.moark.com/v1/yaml) · [返回索引](index.md)