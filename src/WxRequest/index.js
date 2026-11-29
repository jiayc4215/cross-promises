import { uni } from "../platform.js";

const ABSOLUTE_URL_RE = /^https?:\/\//iu;

class WxRequest {
  defaults = {
    baseURL: "",
    url: "",
    data: null,
    method: "GET",
    header: { "Content-type": "application/json" },
    timeout: 60_000,
    isLoading: true,
  };

  interceptors = {
    request: (config) => config,
    response: (response) => response,
  };

  queue = [];
  loadingTimer = null;

  constructor(params = {}) {
    const { adapter, header, ...rest } = params;
    this.adapter = adapter ?? uni;
    this.defaults = {
      ...this.defaults,
      ...rest,
      header: { ...this.defaults.header, ...header },
    };
    this.loadingState = { showing: false };
  }

  getAdapter() {
    if (!this.adapter) {
      throw new Error("未检测到 uni 或 wx 运行环境，请在配置中传入 adapter");
    }
    return this.adapter;
  }

  request(options = {}) {
    const merged = {
      ...this.defaults,
      ...options,
      header: { ...this.defaults.header, ...options.header },
    };
    const intercepted = this.interceptors.request(merged);
    if (!intercepted || typeof intercepted !== "object") {
      return Promise.reject(new TypeError("请求拦截器必须返回请求配置对象"));
    }

    const config = { ...intercepted };
    const baseURL = config.baseURL ?? this.defaults.baseURL;
    config.url = ABSOLUTE_URL_RE.test(config.url)
      ? config.url
      : `${baseURL}${config.url ?? ""}`;

    const { baseURL: _baseURL, isLoading = true, ...nativeOptions } = config;
    const api = this.getAdapter();
    const isUpload = config.method === "UPLOAD";

    if (isLoading && !isUpload) {
      this.enqueueLoading();
    }

    return new Promise((resolve, reject) => {
      const settle = (response, success) => {
        try {
          config[success ? "success" : "fail"]?.(response);
          const result = this.interceptors.response({
            ...response,
            config,
            isSuccess: success,
          });
          if (success) {
            resolve(result);
          } else {
            reject(result);
          }
        } catch (error) {
          reject(error);
        }
      };

      const complete = (response) => {
        try {
          config.complete?.(response);
        } finally {
          if (isLoading && !isUpload) {
            this.dequeueLoading();
          }
        }
      };

      const callbacks = {
        ...nativeOptions,
        success: (response) => {
          let result = response;
          if (isUpload && typeof response.data === "string" && response.data) {
            try {
              result = { ...response, data: JSON.parse(response.data) };
            } catch {
              // Preserve non-JSON upload responses.
            }
          }
          settle(result, true);
        },
        fail: (error) => {
          settle(error, false);
        },
        complete,
      };

      try {
        if (isUpload) {
          api.uploadFile(callbacks);
        } else {
          api.request(callbacks);
        }
      } catch (error) {
        if (isLoading && !isUpload) {
          this.dequeueLoading();
        }
        reject(error);
      }
    });
  }

  clearLoadingTimer() {
    if (this.loadingTimer !== null) {
      clearTimeout(this.loadingTimer);
      this.loadingTimer = null;
    }
  }

  enqueueLoading() {
    this.queue.push("request");
    if (this.loadingState.showing) {
      this.clearLoadingTimer();
      return;
    }

    if (this.loadingTimer === null) {
      this.loadingTimer = setTimeout(() => {
        this.loadingTimer = null;
        this.loadingState.showing = true;
        this.getAdapter().showLoading({ title: "加载中...", mask: true });
      }, 200);
    }
  }

  dequeueLoading() {
    this.queue.pop();
    if (this.queue.length > 0) {
      return;
    }

    if (!this.loadingState.showing) {
      this.clearLoadingTimer();
      return;
    }

    this.clearLoadingTimer();
    this.loadingTimer = setTimeout(() => {
      this.loadingTimer = null;
      this.loadingState.showing = false;
      this.getAdapter().hideLoading();
    }, 50);
  }

  get(url, data = {}, config = {}) {
    return this.request({ url, data, method: "GET", ...config });
  }

  post(url, data = {}, config = {}) {
    return this.request({ url, data, method: "POST", ...config });
  }

  put(url, data = {}, config = {}) {
    return this.request({ url, data, method: "PUT", ...config });
  }

  delete(url, data = {}, config = {}) {
    return this.request({ url, data, method: "DELETE", ...config });
  }

  upload(url, filePath, name = "file", config = {}) {
    return this.request({ url, filePath, name, method: "UPLOAD", ...config });
  }

  // biome-ignore lint/style/useThisInClassMethods: Keep Promise.all on the client instance API.
  all(...promises) {
    return Promise.all(promises);
  }
}

export default WxRequest;
