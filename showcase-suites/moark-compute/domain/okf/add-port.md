---
{"type": "method", "title": "添加公网端口"}
---

# 添加公网端口

POST /compute/instances/ports

默认通过 SSH 隧道访问私有服务。用户明确要求公网服务时才添加指定端口，记录映射和回收计划。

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
          "type": "object",
          "required": [
            "port"
          ],
          "properties": {
            "protocol": {
              "type": "string",
              "enum": [
                "HTTP"
              ]
            },
            "port": {
              "type": "integer"
            }
          }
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
        "ports": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "protocol": {
                "type": "string"
              },
              "port": {
                "type": "integer"
              },
              "url": {
                "type": "string"
              }
            }
          }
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