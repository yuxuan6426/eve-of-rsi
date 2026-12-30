"""Local media evidence primitives with explicit inputs and outputs."""
import argparse, json, math, re, subprocess
from hashlib import file_digest
from pathlib import Path

def run(tool, *args):
    result = subprocess.run([tool, *map(str,args)], capture_output=True, timeout=300)
    if result.returncode:
        raise ValueError(result.stderr.decode("utf-8", "replace")[-800:])
    return result

def digest(path):
    with Path(path).open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()

def probe(path):
    data = json.loads(run("ffprobe", "-v","error","-show_format","-show_streams","-of","json",path).stdout)
    duration = float(data.get("format",{}).get("duration",0))
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError("Invalid media duration")
    return dict(duration=duration,has_audio=any(x["codec_type"]=="audio" for x in data["streams"]),
                has_video=any(x["codec_type"]=="video" for x in data["streams"]))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("operation", choices=["probe","decode","scene-times","frame","pcm"])
    p.add_argument("input",type=Path)
    p.add_argument("--output",type=Path)
    p.add_argument("--time",type=float)
    p.add_argument("--threshold",type=float,default=.3)
    p.add_argument("--rate",type=int,default=16000)
    p.add_argument("--width",type=int,default=960)
    p.add_argument("--quality",type=int,default=3)
    a=p.parse_args()
    source=a.input.resolve(strict=True)
    result={"sha256":digest(source)}
    if a.operation=="probe":
        result.update(probe(source))
    elif a.operation=="decode":
        run("ffmpeg","-v","error","-xerror","-nostdin","-i",source,"-f","null","-")
    elif a.operation=="scene-times":
        if not 0 <= a.threshold <= 1: p.error("invalid threshold")
        output=run("ffmpeg","-hide_banner","-i",source,"-vf",f"select='gt(scene,{a.threshold})',showinfo","-an","-f","null","-")
        result["times"]=[float(t) for t in re.findall(rb"pts_time:([0-9.]+)",output.stderr)]
    else:
        if a.output is None or a.output.resolve()==source or a.output.exists(): p.error("Select a new output file")
        if a.operation=="frame":
            if a.time is None or not math.isfinite(a.time) or a.time<0: p.error("Select a nonnegative timestamp")
            run("ffmpeg","-v","error","-n","-ss",a.time,"-i",source,"-frames:v","1","-vf",f"scale={a.width}:-2","-q:v",a.quality,a.output)
        else:
            run("ffmpeg","-v","error","-n","-i",source,"-vn","-ac","1","-ar",a.rate,"-c:a","pcm_s16le",a.output)
        result.update(output=str(a.output.resolve()),output_sha256=digest(a.output))
    print(json.dumps(result,ensure_ascii=False))

if __name__=="__main__": main()
