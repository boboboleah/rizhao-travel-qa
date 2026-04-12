/**
 * 景点配图 URL。
 * - 万平口、五莲山光明寺：维基共享资源（CC 许可），可长期外链。
 * - 本地图放在 public/images/attractions/，路径以 /images/attractions/ 开头。
 */

export const ATTRACTION_IMAGES = {
  /** 万平口海滨 / 海洋公园（维基：Iswzo, CC BY-SA 4.0） */
  wanpingkouSea:
    'https://commons.wikimedia.org/wiki/Special:FilePath/%E6%97%A5%E7%85%A7%E5%B8%82%E4%B8%87%E5%B9%B3%E5%8F%A3%E6%B5%B7%E6%B4%8B%E5%85%AC%E5%9B%AD2022.jpg?width=1280',
  /** 万平口 — 滨海休闲（示意） */
  wanpingkouResort:
    '/images/attractions/wpk.jpg',
  /** 东夷小镇（本地图） */
  dongyiTown: '/images/attractions/dyxz1.webp',
  dongyiTown2: '/images/attractions/dyxz.png',
  /** 五莲山光明寺（维基：猫猫的日记本, CC BY-SA 3.0） */
  wulianGuangming:
    'https://commons.wikimedia.org/wiki/Special:FilePath/Guang_Ming_Temple_in_Wulian_Moutain_2011-08.JPG?width=1280',
  /** 五莲山 — 溪谷山林（示意） */
  wulianValley:
    'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1280&q=80',
  /** 大青山旅游风景区（可改为本地 /images/attractions/daqingshan1.jpg 等） */
  daqingMountain1:
    'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1280&q=80',
  daqingMountain2:
    'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&w=1280&q=80',
  /** 日照市博物馆 — 建筑/展厅（示意） */
  museumHall:
    '/images/attractions/bwg.jpg',
  /** 博物馆 — 文物展陈（示意） */
  museumBronze:
    '/images/attractions/bwg1.jpg',
  /** 日照市文化馆（可改为本地 /images/attractions/whg1.jpg 等） */
  cultureHall1:
    '/images/attractions/whg.jpg',
  cultureHall2:
    'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1280&q=80',
} as const;
