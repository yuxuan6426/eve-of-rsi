---
{"type": "method", "title": "实例重启"}
---

# 实例重启

POST /compute/instances/reboot

会中断进程。先下载检查点。重启后重新查询 SSH 地址，再验证设备。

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