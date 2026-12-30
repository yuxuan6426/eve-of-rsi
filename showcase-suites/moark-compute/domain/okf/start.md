---
{"type": "method", "title": "实例开机"}
---

# 实例开机

POST /compute/instances/start

with_gpu 默认 true。重新开机可能变更连接地址，先核对计费和库存。无卡开机也收费。

~~~json
{
  "query": {
    "ids": {
      "required": true,
      "schema": {
        "type": "string"
      }
    },
    "with_gpu": {
      "required": false,
      "schema": {
        "type": "boolean",
        "default": true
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
        "error": {
          "type": "string"
        }
      }
    }
  }
}
~~~

[官方定义](https://api.moark.com/v1/yaml) · [返回索引](index.md)