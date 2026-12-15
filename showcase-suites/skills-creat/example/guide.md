# 文本统计

输入 UTF-8 文件。先 normalize 统一换行，再 count 生成 JSON。lines 统计非空行，characters 统计这些行的 Unicode 码点数，排除换行。用原始行数和非空字符复核。可按指定前缀跳过注释，见 [规则](okf/prefix.md)。
