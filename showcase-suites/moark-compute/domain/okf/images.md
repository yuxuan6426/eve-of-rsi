---
{"type": "method", "title": "获取算力镜像列表"}
---

# 获取算力镜像列表

GET /compute/images

用实时返回的 ident 原样填入 image_ident。PyTorch 镜像包含 MACA，勿按 NVIDIA 环境重装驱动。

~~~json
{
  "query": {
    "zone": {
      "required": false,
      "schema": {
        "type": "string"
      }
    },
    "gpu_model_id": {
      "required": false,
      "schema": {
        "type": "integer",
        "format": "int64"
      }
    },
    "gpu_model": {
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
        "ident": {
          "type": "string"
        },
        "vendor": {
          "type": "string"
        },
        "framework": {
          "type": "string"
        },
        "framework_version": {
          "type": "string"
        },
        "language": {
          "type": "string"
        },
        "language_version": {
          "type": "string"
        },
        "driver": {
          "type": "string"
        },
        "driver_version": {
          "type": "string"
        }
      }
    }
  }
}
~~~

[官方定义](https://api.moark.com/v1/yaml) · [返回索引](index.md)