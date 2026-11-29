import { uni } from "../platform";
import { promisify } from "../utils";

/**
 * 地图上下文。
 *
 * 官方 API 里下面这些方法都是回调式，要写 `success` 才能拿到结果。这里把它们统一包装成返回 Promise 的方法，
 * Promise 的值就是 `success` 回调的第一个入参，调用方式和其他 Promise 化的 API 一致。
 *
 * 官方 API 里的 `on`、`$getAppMap` 不做包装，用法保持原样。
 *
 * 已 Promise 化的方法：
 * - `addCustomLayer` 添加个性化图层
 * - `addGroundOverlay` 创建自定义图片图层，图片会随着地图缩放而缩放
 * - `addMarkers` 添加 marker
 * - `fromScreenLocation` 获取屏幕上的点对应的经纬度，坐标原点为地图左上角
 * - `getCenterLocation` 获取当前地图中心的经纬度，返回的是 gcj02 坐标系，可以用于 uni.openLocation
 * - `getRegion` 获取当前地图的视野范围
 * - `getScale` 获取当前地图的缩放级别
 * - `includePoints` 缩放视野展示所有经纬度
 * - `initMarkerCluster` 初始化点聚合的配置，未调用时采用默认配置
 * - `moveAlong` 沿指定路径移动 marker，用于轨迹回放等场景
 * - `moveToLocation` 将地图中心移动到当前定位点，需要配合 map 组件的 show-location 使用
 * - `openMapApp` 拉起地图 APP 选择导航
 * - `removeCustomLayer` 移除个性化图层
 * - `removeGroundOverlay` 移除自定义图片图层
 * - `removeMarkers` 移除 marker
 * - `setCenterOffset` 设置地图中心点偏移，向后向下为增长，屏幕比例范围(0.25~0.75)
 * - `toScreenLocation` 获取经纬度对应的屏幕坐标，坐标原点为地图左上角
 * - `translateMarker` 平移 marker，带动画
 * - `updateGroundOverlay` 更新自定义图片图层
 */

/**
 * 获取地图上下文
 *
 * 拿到上下文后，上面那些回调式方法都已经 Promise 化，可以直接 `await`。
 *
 * 文档 https://uniapp.dcloud.net.cn/api/location/map?id=createmapcontext
 */
export const createMapContext = (mapId, componentInstance) =>
  new Promise((resolve, reject) => {
    try {
      // 拿到上下文后逐个替换方法。绑定 context 是因为去掉 bind 后，方法里的 this 会丢掉。
      const context = uni.createMapContext(mapId, componentInstance);
      context.getCenterLocation = promisify(
        context.getCenterLocation.bind(context)
      );
      context.moveToLocation = promisify(context.moveToLocation.bind(context));
      context.translateMarker = promisify(
        context.translateMarker.bind(context)
      );
      context.includePoints = promisify(context.includePoints.bind(context));
      context.getRegion = promisify(context.getRegion.bind(context));
      context.getScale = promisify(context.getScale.bind(context));
      context.addCustomLayer = promisify(context.addCustomLayer.bind(context));
      context.addGroundOverlay = promisify(
        context.addGroundOverlay.bind(context)
      );
      context.addMarkers = promisify(context.addMarkers.bind(context));
      context.fromScreenLocation = promisify(
        context.fromScreenLocation.bind(context)
      );
      context.initMarkerCluster = promisify(
        context.initMarkerCluster.bind(context)
      );
      context.moveAlong = promisify(context.moveAlong.bind(context));
      context.openMapApp = promisify(context.openMapApp.bind(context));
      context.removeCustomLayer = promisify(
        context.removeCustomLayer.bind(context)
      );
      context.removeGroundOverlay = promisify(
        context.removeGroundOverlay.bind(context)
      );
      context.removeMarkers = promisify(context.removeMarkers.bind(context));
      context.setCenterOffset = promisify(
        context.setCenterOffset.bind(context)
      );
      context.toScreenLocation = promisify(
        context.toScreenLocation.bind(context)
      );
      context.updateGroundOverlay = promisify(
        context.updateGroundOverlay.bind(context)
      );
      resolve(context);
    } catch (error) {
      reject(error);
    }
  });
