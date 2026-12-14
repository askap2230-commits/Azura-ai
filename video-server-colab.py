"""
Server Video AI Gratis untuk Azura AI (PC Lokal GPU atau Google Colab T4).
Jalankan di terminal / Google Colab:
  pip install fastapi uvicorn diffusers transformers accelerate torch imageio imageio-ffmpeg
  python video-server-colab.py
"""
import base64
import tempfile
from typing import Optional
from fastapi import FastAPI
from pydantic import BaseModel
import torch
from diffusers import DiffusionPipeline
from diffusers.utils import export_to_video
import uvicorn

app = FastAPI(title="Azura Video Server (Self-Host)")

# Model ringan yang muat di GPU gratis (misal Colab T4 16GB / RTX 3060 12GB)
MODEL_ID = "ali-vilab/text-to-video-ms-1.7b"
pipe = None

def get_pipe():
    global pipe
    if pipe is None:
        pipe = DiffusionPipeline.from_pretrained(
            MODEL_ID,
            torch_dtype=torch.float16,
            variant="fp16",
        ).to("cuda")
        pipe.enable_model_cpu_offload()
    return pipe

class VideoReq(BaseModel):
    prompt: str
    image_base64: Optional[str] = None
    image_mime: Optional[str] = None

@app.post("/generate")
def generate_video(req: VideoReq):
    p = get_pipe()
    frames = p(req.prompt, num_inference_steps=25, num_frames=16).frames[0]
    with tempfile.NamedTemporaryFile(suffix=".mp4") as tmp:
        export_to_video(frames, tmp.name, fps=8)
        tmp.seek(0)
        b64 = base64.b64encode(tmp.read()).decode("utf-8")
    return {"video_base64": b64}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
