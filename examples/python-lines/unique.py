import sys

lines = sys.stdin.buffer.read().decode("utf-8-sig").splitlines()
unique = dict.fromkeys(lines)
sys.stdout.buffer.write("".join(line + "\n" for line in unique).encode("utf-8"))
