/**
 * 热门景点（静态展示）：沿海 / 山地 / 博物馆
 */

import React from 'react';
import { Typography, Tabs, Card, Row, Col, Image } from 'antd';
import { ATTRACTION_IMAGES } from './attractionImages';
import { BRAND_LOGO_URL } from '../../config/brand';

const { Title, Paragraph, Text } = Typography;

/** 景点配图统一裁切：固定高度 + cover，横竖图对齐 */
const ATTRACTION_IMAGE_HEIGHT = 260;

type SpotCardProps = {
  title: string;
  images: { src: string; alt: string }[];
  children: React.ReactNode;
};

function SpotCard({ title, images, children }: SpotCardProps) {
  return (
    <Card
      style={{ marginBottom: 24, borderRadius: 12, overflow: 'hidden' }}
      styles={{ body: { padding: 0 } }}
    >
      <div style={{ padding: '20px 24px 8px' }}>
        <Title level={4} style={{ marginBottom: 12 }}>
          {title}
        </Title>
        <Paragraph style={{ marginBottom: 16, color: '#4b5563', lineHeight: 1.75 }}>
          {children}
        </Paragraph>
      </div>
      <Row gutter={[12, 12]} style={{ padding: '0 16px 20px' }}>
        {images.map((img) => (
          <Col xs={24} md={images.length > 1 ? 12 : 24} key={img.src + img.alt}>
            <div
              style={{
                width: '100%',
                height: ATTRACTION_IMAGE_HEIGHT,
                borderRadius: 8,
                overflow: 'hidden',
                background: '#f0f2f5',
              }}
            >
              <Image
                src={img.src}
                alt={img.alt}
                preview
                style={{
                  width: '100%',
                  height: ATTRACTION_IMAGE_HEIGHT,
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
            </div>
          </Col>
        ))}
      </Row>
    </Card>
  );
}

const PopularAttractions: React.FC = () => {
  const tabItems = [
    {
      key: 'coastal',
      label: '沿海',
      children: (
        <>
          <SpotCard
            title="万平口海滨风景区"
            images={[
              {
                src: ATTRACTION_IMAGES.wanpingkouSea,
                alt: '日照万平口海洋公园海滨',
              },
              {
                src: ATTRACTION_IMAGES.wanpingkouResort,
                alt: '滨海休闲与水上活动示意',
              },
            ]}
          >
            「旅游来日照，必到万平口」——景区位于日照市区东部沿海，海岸线绵长，沙滩开阔，是体验「蓝天、碧海、金沙滩」的代表性目的地。这里曾承办帆船等水上赛事，配套生态广场、灯塔片区等，可海滨漫步、观海听涛，适合家庭出游与摄影打卡。
          </SpotCard>
          <SpotCard
            title="东夷小镇"
            images={[
              {
                src: ATTRACTION_IMAGES.dongyiTown,
                alt: '东夷小镇景观',
              },
              {
                src: ATTRACTION_IMAGES.dongyiTown2,
                alt: '东夷小镇街景',
              },
            ]}
          >
            东夷小镇毗邻海边，是一座集中展示东夷文化与齐鲁民俗的文旅小镇。青砖灰瓦的街巷里分布特色小吃、非遗手作与主题民宿，夜景灯光与民俗演艺较有氛围，适合半日闲逛、品尝海鲜与本地小吃。
          </SpotCard>
        </>
      ),
    },
    {
      key: 'mountain',
      label: '山地',
      children: (
        <>
          <SpotCard
            title="五莲山风景区"
            images={[
              {
                src: ATTRACTION_IMAGES.wulianGuangming,
                alt: '五莲山光明寺',
              },
              {
                src: ATTRACTION_IMAGES.wulianValley,
                alt: '山林溪谷自然风光示意',
              },
            ]}
          >
            五莲山位于日照市五莲县，以奇峰、怪石、幽洞、清泉和佛教文化著称，光明寺等古迹掩映于山林之间。景区适合登山徒步、避暑吸氧，春可看花、夏可避暑，与九仙山等连线游览能玩上一整天。
          </SpotCard>
          <SpotCard
            title="大青山旅游风景区"
            images={[
              {
                src: ATTRACTION_IMAGES.daqingMountain1,
                alt: '大青山山地风光',
              },
              {
                src: ATTRACTION_IMAGES.daqingMountain2,
                alt: '大青山自然与休闲',
              },
            ]}
          >
            大青山旅游风景区位于日照市五莲县，以山地生态、森林植被与户外休闲为特色，适合登山健身、亲子出游与亲近自然。景区内步道与观景平台较多，四季景色分明，可与五莲山、九仙山等周边山地景点组合规划一日游或周末短途。
          </SpotCard>
        </>
      ),
    },
    {
      key: 'museum',
      label: '博物馆',
      children: (
        <>
          <SpotCard
            title="日照市博物馆"
            images={[
              {
                src: ATTRACTION_IMAGES.museumHall,
                alt: '博物馆展厅氛围示意',
              },
              {
                src: ATTRACTION_IMAGES.museumBronze,
                alt: '文物展陈氛围示意',
              },
            ]}
          >
            日照市博物馆展示日照历史沿革、考古成果与海洋文化，馆藏涵盖龙山文化等珍贵文物，常设展览与临时特展结合，是快速了解「港城」过去与现在的一扇窗口。建议预留 1～2 小时，可提前关注开放时间与预约要求。
          </SpotCard>
          <SpotCard
            title="日照市文化馆"
            images={[
              {
                src: ATTRACTION_IMAGES.cultureHall1,
                alt: '日照市文化馆场馆氛围',
              },
              {
                src: ATTRACTION_IMAGES.cultureHall2,
                alt: '群众文化活动与展演空间示意',
              },
            ]}
          >
            日照市文化馆是面向市民开展群众文化服务的重要阵地，常年举办书画展览、非遗展示、公益培训、文艺演出与读书推广等活动，场地兼具展览、排练与小剧场功能。关注官方公告可获取开放时间、活动报名与夜场安排，适合家庭与文艺爱好者参与。
          </SpotCard>
        </>
      ),
    },
  ];

  return (
    <div style={{ minHeight: 'calc(100vh - 64px - 80px)', background: '#f5f7fa' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 16px 48px' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <img
            src={BRAND_LOGO_URL}
            alt=""
            width={48}
            height={48}
            style={{ display: 'block', margin: '0 auto 12px' }}
            aria-hidden
          />
          <Title level={2} style={{ marginBottom: 8 }}>
            热门景点
          </Title>
          <Text type="secondary" style={{ fontSize: 15 }}>
            按沿海、山地、博物馆分类浏览日照代表性目的地（配图含维基共享资源与版权友好的示意图）
          </Text>
        </div>

        <Tabs defaultActiveKey="coastal" size="large" items={tabItems} />

        <Paragraph type="secondary" style={{ marginTop: 24, fontSize: 12, textAlign: 'center' }}>
          图片来自维基共享资源。
        </Paragraph>
      </div>
    </div>
  );
};

export default PopularAttractions;
