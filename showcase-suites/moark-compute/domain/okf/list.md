---
{"type": "method", "title": "查询算力实例列表"}
---

# 查询算力实例列表

GET /compute/instances

按创建回执 ID 精确匹配。SSH 从 ssh_props 的 ssh_host、ssh_port、ssh_user 读取。仅输出必要字段，禁止打印整个响应。

~~~json
{
  "query": {
    "ids": {
      "required": false,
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
        "gpu_model": {
          "type": "string"
        },
        "zone": {
          "type": "string"
        },
        "gpu_num": {
          "type": "integer"
        },
        "billing_type": {
          "type": "string",
          "enum": [
            "pay_as_you_go",
            "daily",
            "weekly",
            "monthly"
          ]
        },
        "system_disk_rate": {
          "type": "number",
          "format": "double"
        },
        "data_disk_rate": {
          "type": "number",
          "format": "double"
        },
        "ssh_props": {
          "type": "object"
        },
        "status": {
          "type": "string",
          "enum": [
            "restarting",
            "pending",
            "running",
            "stopped",
            "failed"
          ]
        },
        "created_at": {
          "type": "integer",
          "format": "int64"
        },
        "updated_at": {
          "type": "integer",
          "format": "int64"
        },
        "expired_at": {
          "type": "integer",
          "format": "int64"
        },
        "started_at": {
          "type": "integer",
          "format": "int64"
        },
        "stopped_at": {
          "type": "integer",
          "format": "int64"
        }
      }
    }
  }
}
~~~

[官方定义](https://api.moark.com/v1/yaml) · [返回索引](index.md)