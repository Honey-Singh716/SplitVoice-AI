# Running VoiceSplit AI on a Free Cloud GPU

If you don't have an NVIDIA GPU on your laptop, you can run the VoiceSplit worker on a **free Google Colab T4 GPU** (or Kaggle T4×2 GPU). The worker polls your backend, separates audio on CUDA (auto-detected by `StemSeparationAdapter`), and uploads all stems in parallel.

## Quick Setup (Google Colab)

1. **Expose your backend** so the Colab worker can reach it:
   ```powershell
   cloudflared tunnel --url http://127.0.0.1:8000
   ```
   Copy the generated `https://....trycloudflare.com` URL. (Or use your deployed production backend URL.)

2. **Open the notebook**:
   - Upload [colab_gpu_worker.ipynb](./colab_gpu_worker.ipynb) to [Google Colab](https://colab.research.google.com).
   - Select **Runtime → Change runtime type → T4 GPU**.

3. **Run Steps 1–5**:
   - Verify CUDA is available (`nvidia-smi`).
   - Clone your repository (or upload `ai-engine/` + `local-worker/`).
   - Set `BACKEND_URL` (and `WORKER_SHARED_SECRET` if configured in `backend/.env`).
   - Pre-download `htdemucs` weights.
   - Start `worker.main()` — any `pending` job in your VoiceSplit app will be claimed and processed on the T4 GPU automatically.
