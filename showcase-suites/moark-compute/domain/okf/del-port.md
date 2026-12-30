---
{"type": "method", "title": "删除公网端口"}
---

# 删除公网端口

DELETE /compute/instances/ports

核对目标实例和端口列表，按条检查操作结果，避免影响其他服务。

~~~json
{
  "query": {},
  "body": {
    "type": "object",
    "required": [
      "ids",
      "ports"
    ],
    "properties": {
      "ids": {
        "type": "string"
      },
      "ports": {
        "type": "array",
        "items": {
          "type": "integer"
        }
      }
    }
  },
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
        "error": {
          "type": "string"
        }
      }
    }
  }
}
~~~

[官方定义](https://api.moark.com/v1/yaml) · [返回索引](index.md)