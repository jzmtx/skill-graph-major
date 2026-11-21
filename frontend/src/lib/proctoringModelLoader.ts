/**
 * Proctoring AI Model Loader Singleton
 * Provides resilient multi-CDN script injection with fallbacks and global caching
 * for TensorFlow.js and COCO-SSD.
 */

export interface ModelLoadProgress {
  status: 'idle' | 'loading' | 'ready' | 'error';
  message: string;
  error?: string | null;
}

type ModelStatusListener = (progress: ModelLoadProgress) => void;

let cachedModel: any = null;
let loadPromise: Promise<any> | null = null;
let currentProgress: ModelLoadProgress = {
  status: 'idle',
  message: 'AI Vision Engine idle'
};

const listeners = new Set<ModelStatusListener>();

function notify(progress: ModelLoadProgress) {
  currentProgress = progress;
  listeners.forEach(fn => {
    try {
      fn(progress);
    } catch (e) {
      console.warn('[ModelLoader] Listener notification error:', e);
    }
  });
}

export function subscribeModelProgress(listener: ModelStatusListener): () => void {
  listeners.add(listener);
  // Immediately call with current state
  listener(currentProgress);
  return () => {
    listeners.delete(listener);
  };
}

export function getCachedProctoringModel(): any {
  if (typeof window !== 'undefined' && (window as any).__cocoModelInstance) {
    return (window as any).__cocoModelInstance;
  }
  return cachedModel;
}

export function isProctoringModelReady(): boolean {
  return Boolean(getCachedProctoringModel());
}

/**
 * Robust script injector supporting multiple fallback CDN URLs
 */
async function injectScriptWithFallbacks(
  urls: string[],
  isLoadedCheck: () => boolean,
  timeoutMs = 12000
): Promise<void> {
  if (typeof window === 'undefined') return;

  if (isLoadedCheck()) return;

  for (let uIdx = 0; uIdx < urls.length; uIdx++) {
    const src = urls[uIdx];
    try {
      await new Promise<void>((resolve, reject) => {
        if (isLoadedCheck()) {
          resolve();
          return;
        }

        const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null;
        if (existing) {
          if (isLoadedCheck()) {
            resolve();
            return;
          }
          const onLoad = () => {
            existing.removeEventListener('load', onLoad);
            if (isLoadedCheck()) resolve();
            else reject(new Error(`Script loaded but check failed for ${src}`));
          };
          existing.addEventListener('load', onLoad);
          existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
          
          const interval = setInterval(() => {
            if (isLoadedCheck()) {
              clearInterval(interval);
              resolve();
            }
          }, 100);

          setTimeout(() => {
            clearInterval(interval);
            if (isLoadedCheck()) resolve();
            else reject(new Error(`Timeout waiting for existing script ${src}`));
          }, timeoutMs);
          return;
        }

        const script = document.createElement('script');
        script.src = src;
        script.async = false;
        script.crossOrigin = 'anonymous';

        const timer = setTimeout(() => {
          script.onerror = null;
          script.onload = null;
          reject(new Error(`Timeout (${timeoutMs}ms) loading ${src}`));
        }, timeoutMs);

        script.onload = () => {
          clearTimeout(timer);
          // Allow microtask tick for global variables to mount
          setTimeout(() => {
            if (isLoadedCheck()) resolve();
            else {
              // Retry short check loop
              let checks = 0;
              const checkTick = setInterval(() => {
                checks++;
                if (isLoadedCheck()) {
                  clearInterval(checkTick);
                  resolve();
                } else if (checks > 15) {
                  clearInterval(checkTick);
                  reject(new Error(`Global object missing after loading ${src}`));
                }
              }, 100);
            }
          }, 50);
        };

        script.onerror = (err) => {
          clearTimeout(timer);
          reject(new Error(`Error loading script from ${src}: ${err}`));
        };

        document.head.appendChild(script);
      });

      // If we got here, this CDN url succeeded!
      return;
    } catch (cdnErr) {
      console.warn(`[ModelLoader] CDN url attempt failed: ${src}`, cdnErr);
      if (uIdx === urls.length - 1) {
        throw cdnErr; // Rethrow if all CDNs exhausted
      }
    }
  }
}

/**
 * Main entry point: Loads TensorFlow.js & COCO-SSD singleton
 */
export async function getOrLoadProctoringModel(): Promise<any> {
  if (typeof window === 'undefined') return null;

  // Check memory cache
  const existing = getCachedProctoringModel();
  if (existing) {
    notify({ status: 'ready', message: 'AI Vision Engine Ready' });
    return existing;
  }

  // Deduplicate inflight load requests
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    try {
      notify({ status: 'loading', message: 'Initializing TensorFlow.js runtime...' });

      // 1. Inject TensorFlow.js runtime with multi-CDN fallbacks
      const tfUrls = [
        'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
        'https://unpkg.com/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/tensorflow/4.22.0/tf.min.js'
      ];

      await injectScriptWithFallbacks(tfUrls, () => Boolean((window as any).tf), 15000);

      // Verify window.tf
      let tfReady = Boolean((window as any).tf);
      if (!tfReady) {
        for (let i = 0; i < 20; i++) {
          await new Promise(r => setTimeout(r, 100));
          if ((window as any).tf) {
            tfReady = true;
            break;
          }
        }
      }

      if (!tfReady) {
        throw new Error('TensorFlow.js failed to initialize on window object');
      }

      notify({ status: 'loading', message: 'Downloading AI Vision Object Detection neural weights...' });

      // 2. Inject COCO-SSD with multi-CDN fallbacks
      const cocoUrls = [
        'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js',
        'https://unpkg.com/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js'
      ];

      await injectScriptWithFallbacks(cocoUrls, () => Boolean((window as any).cocoSsd), 15000);

      if (!(window as any).cocoSsd) {
        throw new Error('COCO-SSD library failed to initialize on window object');
      }

      notify({ status: 'loading', message: 'Warming up Neural Network inference engine...' });

      // 3. Load COCO-SSD model with lite_mobilenet_v2 base for high-speed client-side execution
      const model = await (window as any).cocoSsd.load({ base: 'lite_mobilenet_v2' });

      cachedModel = model;
      (window as any).__cocoModelInstance = model;

      notify({ status: 'ready', message: 'AI Vision Engine Armed & Ready' });
      return model;
    } catch (err: any) {
      console.error('[ModelLoader] Failed to load proctoring neural net:', err);
      const errMsg = err?.message || 'Neural network failed to initialize';
      notify({ status: 'error', message: 'AI Vision neural weights offline', error: errMsg });
      loadPromise = null;
      throw err;
    }
  })();

  return loadPromise;
}
