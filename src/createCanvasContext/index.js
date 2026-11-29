import { uni } from "../platform";

/**
 * 创建 canvas 绘图上下文
 *
 * 文档 https://uniapp.dcloud.net.cn/api/canvas/createCanvasContext?id=createcanvascontext
 */
export const createCanvasContext = (canvasId, componentInstance) =>
  uni.createCanvasContext(canvasId, componentInstance);
