import type { CSSProperties } from 'react';
import { Button, Card, Row, Col, Typography, Space } from 'antd';
import { GlobalOutlined, SoundOutlined, RobotOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/auth.store';
import { BRAND_LOGO_URL } from '../../config/brand';

const { Title, Paragraph } = Typography;

/** 首页左右翼配图（可替换 public/images/home/ 下文件） */
const HOME_HERO_SIDE = '/images/home/hero-side.jpg';
const HOME_CTA_SIDE = '/images/home/cta-side.jpg';

/** 主区：偏海蓝调的靛紫，与沙滩海水照片更易衔接 */
const HERO_CENTER_BG =
  'linear-gradient(160deg, #4a56b8 0%, #5a62d4 32%, #6b5cc4 58%, #7a63a3 100%)';

/** CTA：低饱和玫瑰珊瑚色，贴近日出/晚霞海岸的暖调 */
const CTA_CENTER_BG =
  'linear-gradient(165deg, #e5b0c8 0%, #dfa0b0 38%, #d8898f 72%, #cf7a82 100%)';

/** 左侧图：由外向内叠加深色压边 + 向内融入主区色 */
const BLEND_HERO_LEFT =
  'linear-gradient(90deg, rgba(15,23,42,0.5) 0%, rgba(15,23,42,0.12) 28%, transparent 45%, rgba(90,98,212,0.5) 72%, rgba(106,92,196,0.92) 100%)';
const BLEND_HERO_RIGHT =
  'linear-gradient(270deg, rgba(15,23,42,0.5) 0%, rgba(15,23,42,0.12) 28%, transparent 45%, rgba(90,98,212,0.5) 72%, rgba(106,92,196,0.92) 100%)';

const BLEND_CTA_LEFT =
  'linear-gradient(90deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0.08) 26%, transparent 42%, rgba(232,180,200,0.45) 68%, rgba(220,130,150,0.9) 100%)';
const BLEND_CTA_RIGHT =
  'linear-gradient(270deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0.08) 26%, transparent 42%, rgba(232,180,200,0.45) 68%, rgba(220,130,150,0.9) 100%)';

type SideMode = 'hero' | 'cta';
type SidePosition = 'left' | 'right';

function SidePanelImage({ src, mode, position }: { src: string; mode: SideMode; position: SidePosition }) {
  const blend =
    mode === 'hero'
      ? position === 'left'
        ? BLEND_HERO_LEFT
        : BLEND_HERO_RIGHT
      : position === 'left'
        ? BLEND_CTA_LEFT
        : BLEND_CTA_RIGHT;

  const imgStyle: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
    transform: position === 'right' ? 'scaleX(-1)' : undefined,
    filter: 'saturate(0.92) contrast(1.02)',
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        minHeight: 360,
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <img src={src} alt="" aria-hidden style={imgStyle} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: blend,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

const Home = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();

  const features = [
    {
      icon: <RobotOutlined style={{ fontSize: '48px', color: '#5a62d4' }} />,
      title: 'RAG 智能问答',
      description: '基于 LLM 与 RAG 技术，精准解答日照市旅游景点相关问题',
      color: '#5a62d4',
    },
    {
      icon: <SoundOutlined style={{ fontSize: '48px', color: '#52c41a' }} />,
      title: '语音交互',
      description: '支持语音输入，让提问更加便捷自然',
      color: '#52c41a',
    },
    {
      icon: <GlobalOutlined style={{ fontSize: '48px', color: '#fa8c16' }} />,
      title: '地图导航',
      description: '提问景点名称可自动定位，支持路线规划与导航',
      color: '#fa8c16',
    },
  ];

  return (
    <div style={{ minHeight: '100vh' }}>
      {/* Hero：左右图 + 渐变遮罩融入中间色带 */}
      <section
        style={{
          position: 'relative',
          overflow: 'hidden',
          margin: 0,
          padding: 0,
          boxShadow: '0 12px 40px rgba(15, 23, 42, 0.08)',
        }}
      >
        <Row gutter={0} align="stretch" wrap={false} style={{ minHeight: 380 }}>
          <Col xs={0} lg={5} style={{ padding: 0 }}>
            <SidePanelImage src={HOME_HERO_SIDE} mode="hero" position="left" />
          </Col>
          <Col xs={24} lg={14} style={{ padding: 0 }}>
            <div
              style={{
                background: HERO_CENTER_BG,
                color: 'white',
                padding: '80px 28px',
                position: 'relative',
                minHeight: 380,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                boxShadow: 'inset 0 0 100px rgba(0,0,0,0.06)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  background:
                    'url("data:image/svg+xml,%3Csvg width=\\"60\\" height=\\"60\\" viewBox=\\"0 0 60 60\\" xmlns=\\"http://www.w3.org/2000/svg\\"%3E%3Cg fill=\\"none\\" fill-rule=\\"evenodd\\"%3E%3Cg fill=\\"%23ffffff\\" fill-opacity=\\"0.06\\"%3E%3Ccircle cx=\\"30\\" cy=\\"30\\" r=\\"2\\"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")',
                  pointerEvents: 'none',
                }}
              />
              <div style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
                <img
                  src={BRAND_LOGO_URL}
                  alt=""
                  width={72}
                  height={72}
                  aria-hidden
                  style={{
                    display: 'block',
                    margin: '0 auto 20px',
                    filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.2))',
                  }}
                />
                <Title
                  level={1}
                  style={{
                    color: 'white',
                    marginBottom: '24px',
                    fontSize: 'clamp(1.75rem, 4vw, 3.5rem)',
                    fontWeight: 'bold',
                    textShadow: '0 2px 24px rgba(0,0,0,0.15)',
                  }}
                >
                  海宝·日照海知道问答助手
                </Title>
                <Paragraph
                  style={{
                    fontSize: '1.125rem',
                    color: 'rgba(255,255,255,0.92)',
                    marginBottom: '32px',
                    maxWidth: '600px',
                    margin: '0 auto 32px',
                    lineHeight: 1.75,
                  }}
                >
                  基于 RAG 与 LLM 技术，为您解答日照市万平口、灯塔、海滨森林公园等景点的
                  门票、开放时间、交通、玩法等问题，支持语音输入与地图导航。
                </Paragraph>
                <Space size="large" wrap>
                  {isAuthenticated ? (
                    <Button
                      type="primary"
                      size="large"
                      onClick={() => navigate('/qa')}
                      style={{
                        background: 'white',
                        color: '#4f5eb8',
                        border: 'none',
                        height: '48px',
                        padding: '0 32px',
                        fontSize: '16px',
                        fontWeight: 'bold',
                        boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
                      }}
                    >
                      开始智能问答
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="primary"
                        size="large"
                        onClick={() => navigate('/register')}
                        style={{
                          background: 'white',
                          color: '#4f5eb8',
                          border: 'none',
                          height: '48px',
                          padding: '0 32px',
                          fontSize: '16px',
                          fontWeight: 'bold',
                          boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
                        }}
                      >
                        立即注册
                      </Button>
                      <Button
                        size="large"
                        onClick={() => navigate('/login')}
                        style={{
                          border: '2px solid rgba(255,255,255,0.85)',
                          color: 'white',
                          background: 'rgba(255,255,255,0.12)',
                          height: '48px',
                          padding: '0 32px',
                          fontSize: '16px',
                          fontWeight: 'bold',
                        }}
                      >
                        登录
                      </Button>
                    </>
                  )}
                </Space>
              </div>
            </div>
          </Col>
          <Col xs={0} lg={5} style={{ padding: 0 }}>
            <SidePanelImage src={HOME_HERO_SIDE} mode="hero" position="right" />
          </Col>
        </Row>
      </section>

      {/* Features Section */}
      <section style={{ padding: '80px 0', background: 'white' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 16px' }}>
          <div style={{ textAlign: 'center', marginBottom: '64px' }}>
            <Title level={2} style={{ fontSize: '2.5rem', marginBottom: '16px', color: '#1f2937' }}>
              我是海宝，我能做什么？
            </Title>
            <Paragraph style={{ fontSize: '1.125rem', color: '#6b7280', maxWidth: '600px', margin: '0 auto' }}>
              结合 RAG 检索增强生成与大型语言模型，基于日照市旅游知识库，
              为您提供准确、专业的景点问答与导航服务。
            </Paragraph>
          </div>

          <Row gutter={[32, 32]} justify="center" style={{ maxWidth: '1200px', margin: '0 auto' }}>
            {features.map((feature, index) => (
              <Col xs={24} sm={24} md={8} lg={8} xl={8} key={index} style={{ display: 'flex', justifyContent: 'center' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    transition: 'all 0.3s ease',
                    borderRadius: '12px',
                    width: '100%',
                    maxWidth: '360px',
                  }}
                  styles={{ body: { padding: '32px 24px' } }}
                >
                  <div style={{ marginBottom: '24px' }}>{feature.icon}</div>
                  <Title level={4} style={{ marginBottom: '16px', color: '#1f2937' }}>
                    {feature.title}
                  </Title>
                  <Paragraph style={{ color: '#6b7280', margin: 0 }}>{feature.description}</Paragraph>
                </Card>
              </Col>
            ))}
          </Row>
        </div>
      </section>

      {/* CTA：左右沿海图 + 玫瑰珊瑚主区 */}
      <section
        style={{
          position: 'relative',
          overflow: 'hidden',
          margin: 0,
          padding: 0,
          boxShadow: '0 -8px 32px rgba(15, 23, 42, 0.06)',
        }}
      >
        <Row gutter={0} align="stretch" wrap={false} style={{ minHeight: 320 }}>
          <Col xs={0} lg={5} style={{ padding: 0 }}>
            <SidePanelImage src={HOME_CTA_SIDE} mode="cta" position="left" />
          </Col>
          <Col xs={24} lg={14} style={{ padding: 0 }}>
            <div
              style={{
                background: CTA_CENTER_BG,
                padding: '80px 28px',
                color: 'white',
                textAlign: 'center',
                minHeight: 320,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                boxShadow: 'inset 0 0 80px rgba(255,255,255,0.08)',
              }}
            >
              <Title
                level={2}
                style={{
                  color: 'white',
                  marginBottom: '24px',
                  fontSize: 'clamp(1.5rem, 3.5vw, 2.5rem)',
                  textShadow: '0 2px 20px rgba(0,0,0,0.12)',
                }}
              >
                准备探索日照旅游？
              </Title>
              <Paragraph style={{ fontSize: '1.125rem', color: 'rgba(255,255,255,0.95)', marginBottom: '32px', lineHeight: 1.75 }}>
                立即注册登录，体验日照市旅游景点智能问答服务。
              </Paragraph>
              {!isAuthenticated && (
                <div>
                  <Button
                    type="primary"
                    size="large"
                    onClick={() => navigate('/register')}
                    style={{
                      background: 'white',
                      color: '#b84d62',
                      border: 'none',
                      height: '48px',
                      padding: '0 32px',
                      fontSize: '16px',
                      fontWeight: 'bold',
                      boxShadow: '0 4px 14px rgba(0,0,0,0.1)',
                    }}
                  >
                    免费注册
                  </Button>
                </div>
              )}
            </div>
          </Col>
          <Col xs={0} lg={5} style={{ padding: 0 }}>
            <SidePanelImage src={HOME_CTA_SIDE} mode="cta" position="right" />
          </Col>
        </Row>
      </section>
    </div>
  );
};

export default Home;
