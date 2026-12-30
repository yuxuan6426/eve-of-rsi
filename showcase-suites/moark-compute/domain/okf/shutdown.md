---
{"type": "method", "title": "实例关机"}
---

# 实例关机

POST /compute/instances/shutdown

只操作本任务 ID。轮询 stopped，核对状态后再报告停止计费。关机存储有期限。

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