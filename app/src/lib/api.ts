const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');

export type Prediction = {
  status: string;
  confidence: number; // 0-100
  probabilities: Record<string, number>;
  gradcam?: string; // data URI: Grad-CAM heatmap blended on the photo
  heatmap?: string; // data URI: Grad-CAM heatmap only
  quality?: {
    brightness: number;
    contrast: number;
    sharpness: number;
    score: number;
    ok: boolean;
    warnings: string[];
  };
};

/** Sends a base64 image to the FastAPI PyTorch model server. Works on web, iOS and Android. */
export async function predictHV(base64Image: string): Promise<Prediction> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${API_URL}/predict/base64`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: base64Image, gradcam: true }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail ?? `Model server error (${res.status})`);
    }
    return (await res.json()) as Prediction;
  } catch (e: any) {
    if (e.name === 'AbortError') throw new Error('Model server timed out.');
    if (e.message?.includes('Network request failed') || e.message?.includes('Failed to fetch')) {
      throw new Error(`Cannot reach the model server at ${API_URL}. Is it running?`);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
