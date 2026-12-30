---
{"type": "method", "title": "实例销毁"}
---

# 实例销毁

POST /compute/instances/delete

不可恢复。核对 ID 与本地结果校验记录。关机后销毁并查列表确认消失。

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
        "error": {
          "type": "string"
        }
      }
    }
  }
}
~~~

[官方定义](https://api.moark.com/v1/yaml) · [返回索引](index.md)