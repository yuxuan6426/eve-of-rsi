---
{"type": "method", "title": "获取算力型号列表"}
---

# 获取算力型号列表

GET /compute/specs

按 zone、gpu_model_id 和 gpu_vram 三项匹配。规格存在不保证库存。默认 metax、25、16，单卡。

~~~json
{
  "query": {
    "zone": {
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
        "zone": {
          "type": "string"
        },
        "gpu_model": {
          "type": "string"
        },
        "gpu_model_id": {
          "type": "integer"
        },
        "max_gpu_per_node": {
          "type": "integer"
        },
        "gpu_vram": {
          "type": "integer"
        },
        "hour_price": {
          "type": "number",
          "format": "decimal"
        },
        "is_virtual_gpu": {
          "type": "boolean"
        },
        "cpu_model": {
          "type": "boolean"
        },
        "cpu_hour_price": {
          "type": "number",
          "format": "decimal"
        }
      }
    }
  }
}
~~~

[官方定义](https://api.moark.com/v1/yaml) · [返回索引](index.md)