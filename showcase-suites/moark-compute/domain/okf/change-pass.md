---
{"type": "method", "title": "修改实例密码"}
---

# 修改实例密码

POST /compute/instances/change-pass

变更会使旧密码失效。不得写进命令行、日志或仓库。手动变更会使本工具的 DPAPI 缓存失效。

~~~json
{
  "query": {},
  "body": {
    "type": "object",
    "required": [
      "ids",
      "password"
    ],
    "properties": {
      "ids": {
        "type": "string"
      },
      "password": {
        "type": "string"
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