import { uni } from "../platform";

/**
 * 创建 live-pusher 上下文 livePusherContext 对象
 *
 * 文档 https://uniapp.dcloud.net.cn/api/media/camera-context
 */
export const createLivePusherContext = (livePusherId, componentInstance) =>
  uni.createLivePusherContext(livePusherId, componentInstance);
