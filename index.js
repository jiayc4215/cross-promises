// 获取当前运行环境对应的请求宿主（优先识别 uni-app，其次微信小程序）
function getDefaultAdapter() {
  if (typeof uni !== "undefined") return uni;
  if (typeof wx !== "undefined") return wx;
  return null;
}

// 创建 WxRequest 类，通过类的方式进行封装，会让代码更具有复用性，也可以方便添加新的属性和方法
class WxRequest {
  // 默认参数对象
  defaults = {
    baseURL: "", // 请求基准地址
    url: "", // 开发者服务器接口地址
    data: null, // 请求参数
    method: "GET", // 默认请求方法
    // 请求头
    header: {
      "Content-type": "application/json", // 设置数据的交互格式
    },
    timeout: 60000, // 小程序默认超时时间是 60000，一分钟
    isLoading: true, // 是否显示 loading 提示框
  };

  // 定义拦截器对象，包含请求拦截器和响应拦截器方法，方便在请求或响应之前进行处理。
  interceptors = {
    // 请求拦截器
    request: (config) => config,
    // 响应拦截器
    response: (response) => response,
  };

  // 定义数组队列，用来存储请求队列、存储请求标识
  queue = [];
  // 统一管理“延迟显示”或“延迟隐藏”的定时器（两者互斥，同一时间只会有一个）
  loadingTimer = null;
  // 标记当前是否正在展示 loading
  isLoadingShowing = false;

  /**
   * @description 定义 constructor 构造函数，用于创建和初始化类的属性和方法
   * @param {Object} params 用户传入的请求配置项，支持通过 adapter 手动指定 uni 或 wx
   */
  constructor(params = {}) {
    const { adapter, ...rest } = params;

    // 适配器优先使用用户传入的 adapter，否则自动识别 uni / wx
    this.adapter = adapter || getDefaultAdapter();

    // 使用 Object.assign 合并默认参数以及传递的请求参数
    this.defaults = Object.assign({}, this.defaults, rest);
  }

  /**
   * @description 获取当前可用的端 API 对象（uni 或 wx）
   */
  getAdapter() {
    const api = this.adapter || getDefaultAdapter();
    if (!api) {
      throw new Error("未检测到 uni 或 wx 运行环境，请在配置中传入 adapter");
    }
    return api;
  }

  /**
   * @description 发起请求的方法
   * @param { Object} options 请求配置选项，同 wx.request / uni.request 请求配置选项
   * @returns Promise
   */
  request(options) {
    const api = this.getAdapter();

    // 合并请求参数
    options = { ...this.defaults, ...options };

    // 在发送请求之前调用请求拦截器（拿到的是未拼接 baseURL 的原始地址）
    options = this.interceptors.request(options);

    // 拼接完整的请求地址（完整外部地址原样使用）
    options.url = /^https?:\/\//i.test(options.url)
      ? options.url
      : this.defaults.baseURL + options.url;

    // 控制 loading 的显示与隐藏
    if (options.isLoading && options.method !== "UPLOAD") {
      this.enqueueLoading();
    }

    // 实例方法：需要使用 promise 封装 request，处理异步请求
    return new Promise((resolve, reject) => {
      // 如果 method 等于 UPLOAD 说明需要调用 uploadFile() 方法
      // 否则调用的是 request() 方法
      if (options.method === "UPLOAD") {
        api.uploadFile({
          ...options,

          success: (res) => {
            // 服务器返回 JSON 字符串时转成对象；空响应或非 JSON 保持原样
            if (typeof res.data === "string" && res.data) {
              try {
                res.data = JSON.parse(res.data);
              } catch (e) {}
            }

            // 合并参数
            const mergeRes = Object.assign({}, res, {
              config: options,
              isSuccess: true,
            });

            resolve(this.interceptors.response(mergeRes));
          },

          fail: (err) => {
            // 合并参数
            const mergeErr = Object.assign({}, err, {
              config: options,
              isSuccess: false,
            });

            reject(this.interceptors.response(mergeErr));
          },
        });
      } else {
        api.request({
          ...options,

          // 接口调用成功的回调函数
          success: (res) => {
            // 不管接口成功还是失败，都需要调用响应拦截器
            const mergeRes = Object.assign({}, res, {
              config: options, //请求参数
              isSuccess: true, //执行了isSuccess
            });
            resolve(this.interceptors.response(mergeRes));
          },

          // 接口调用失败的回调函数
          fail: (err) => {
            // 不管接口成功还是失败，都需要调用响应拦截器
            const mergeRes = Object.assign({}, err, {
              config: options, //请求参数
              isSuccess: false, //执行了fail
            });
            reject(this.interceptors.response(mergeRes));
          },
          complete: () => {
            // 如果需要显示 loading ，那么就需要控制 loading 的隐藏
            if (options.isLoading && options.method !== "UPLOAD") {
              this.dequeueLoading();
            }
          },
        });
      }
    });
  }

  clearLoadingTimer() {
    clearTimeout(this.loadingTimer);
    this.loadingTimer = null;
  }

  /**
   * @description 请求入队：延迟展示 loading，避免快速请求或连续请求闪烁
   */
  enqueueLoading() {
    this.queue.push("request");

    // 已经在展示中：取消可能存在的“延迟关闭”定时器，保持展示不闪烁
    if (this.isLoadingShowing) {
      this.clearLoadingTimer();
      return;
    }

    // 未展示且尚未排期：200ms 后再展示，快速请求来不及触发就不会弹窗
    if (!this.loadingTimer) {
      this.loadingTimer = setTimeout(() => {
        this.loadingTimer = null;
        this.isLoadingShowing = true;
        this.getAdapter().showLoading({ title: "加载中...", mask: true });
      }, 200);
    }
  }

  /**
   * @description 请求出队：队列清空后取消未触发的展示或延迟关闭 loading
   */
  dequeueLoading() {
    this.queue.pop();
    if (this.queue.length > 0) return;

    // 还没来得及展示就结束了：直接取消“延迟展示”定时器
    if (!this.isLoadingShowing) {
      this.clearLoadingTimer();
      return;
    }

    // 已展示：延迟 50ms 关闭，给紧接着发起的连续请求留出取消窗口
    this.clearLoadingTimer();
    this.loadingTimer = setTimeout(() => {
      this.loadingTimer = null;
      this.isLoadingShowing = false;
      this.getAdapter().hideLoading();
    }, 50);
  }
  /**
   * @description 封装 GET 实例方法
   * @param {*} url 请求地址
   * @param {*} data 请求参数
   * @param {*} config 其他请求配置项
   * @returns Promise
   */
  get(url, data = {}, config = {}) {
    return this.request(Object.assign({ url, data, method: "GET" }, config));
  }

  /**
   * @description 封装 POST 实例方法
   * @param {*} url 请求地址
   * @param {*} data 请求参数
   * @param {*} config 其他请求配置项
   * @returns Promise
   */
  post(url, data = {}, config = {}) {
    return this.request(Object.assign({ url, data, method: "POST" }, config));
  }

  /**
   * @description 封封装 PUT 实例方法
   * @param {*} url 请求地址
   * @param {*} data 请求参数
   * @param {*} config 其他请求配置项
   * @returns Promise
   */
  put(url, data = {}, config = {}) {
    return this.request(Object.assign({ url, data, method: "PUT" }, config));
  }

  /**
   * @description 封装 DELETE 实例方法
   * @param {*} url 请求地址
   * @param {*} data 请求参数
   * @param {*} config 其他请求配置项
   * @returns Promise
   */
  delete(url, data = {}, config = {}) {
    return this.request(Object.assign({ url, data, method: "DELETE" }, config));
  }
  /**
   * @description upload 实例方法，用来对 wx.uploadFile 进行封装
   * @param {*} url 文件的上传地址、接口地址
   * @param {*} filePath 要上传的文件资源路径
   * @param {*} name 文件对应的 key
   * @param {*} config 其他配置项
   */
  upload(url, filePath, name = "file", config = {}) {
    return this.request(
      Object.assign({ url, filePath, name, method: "UPLOAD" }, config),
    );
  }
  /**
   * @description 处理并发请求
   * @param  {...promise} promise 传入的每一项需要是 Promise
   * @returns Promise
   */
  all(...promise) {
    // 通过展开运算符结束参数 会将传入的参数转为数组
    return Promise.all(promise);
  }
}
export default WxRequest;
