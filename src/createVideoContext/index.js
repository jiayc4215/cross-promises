import { uni } from "../platform";

/**
 * 创建并返回 video 上下文 videoContext 对象
 *
 * 文档 https://uniapp.dcloud.net.cn/api/media/video-context?id=createvideocontext
 */
export const createVideoContext = (videoId, componentInstance) =>
  uni.createVideoContext(videoId, componentInstance);
