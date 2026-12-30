---
{"type": "method", "title": "创建算力实例"}
---

# 创建算力实例

POST /compute/instances

显式指定 gpu_num 和 instance_count 均为 1。运行前保存旧 ID 集合。成功需逐项检查 success 和 id。超时先查列表，禁止盲目重发付费请求。

~~~json
{
  "query": {},
  "body": {
    "type": "object",
    "required": [
      "zone",
      "image_ident"
    ],
    "properties": {
      "zone": {
        "type": "string"
      },
      "gpu_model": {
        "type": "string"
      },
      "gpu_model_id": {
        "type": "integer",
        "format": "int64"
      },
      "gpu_num": {
        "type": "integer",
        "default": 1
      },
      "gpu_vram": {
        "type": "integer"
      },
      "image_ident": {
        "type": "string"
      },
      "password": {
        "type": "string"
      },
      "require_same_host": {
        "type": "boolean",
        "default": false
      },
      "instance_count": {
        "type": "integer",
        "default": 1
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