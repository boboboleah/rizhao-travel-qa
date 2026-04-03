import { Button, Card, Row, Col, Typography, Space } from 'antd';
import { GlobalOutlined, SoundOutlined, RobotOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/auth.store';

const { Title, Paragraph } = Typography;

const Home = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();

  const features = [
    {
      icon: <RobotOutlined style={{ fontSize: '48px', color: '#667eea' }} />,
      title: 'RAG 智能问答',
      description: '基于 LLM 与 RAG 技术，精准解答日照市旅游景点相关问题',
      color: '#667eea',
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
      {/* Hero Section */}
      <section style={{ 
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        padding: '80px 0',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'url("data:image/svg+xml,%3Csvg width="60" height="60" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"%3E%3Cg fill="none" fill-rule="evenodd"%3E%3Cg fill="%23ffffff" fill-opacity="0.1"%3E%3Ccircle cx="30" cy="30" r="2"/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")',
        }} />
        <div style={{ 
          maxWidth: '1280px', 
          margin: '0 auto', 
          padding: '0 16px', 
          textAlign: 'center',
          position: 'relative', 
          zIndex: 1 
        }}>
          <Title level={1} style={{ color: 'white', marginBottom: '24px', fontSize: '3.5rem', fontWeight: 'bold' }}>
            日照市旅游景点智能问答系统
          </Title>
          <Paragraph style={{ fontSize: '1.25rem', color: 'rgba(255,255,255,0.9)', marginBottom: '32px', maxWidth: '600px', margin: '0 auto 32px' }}>
            基于 RAG 与 LLM 技术，为您解答日照市万平口、灯塔、海滨森林公园等景点的
            门票、开放时间、交通、玩法等问题，支持语音输入与地图导航。
          </Paragraph>
          <Space size="large">
            {isAuthenticated ? (
              <Button
                type="primary"
                size="large"
                onClick={() => navigate('/qa')}
                style={{ 
                  background: 'white', 
                  color: '#1890ff', 
                  border: 'none',
                  height: '48px',
                  padding: '0 32px',
                  fontSize: '16px',
                  fontWeight: 'bold'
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
                    color: '#1890ff', 
                    border: 'none',
                    height: '48px',
                    padding: '0 32px',
                    fontSize: '16px',
                    fontWeight: 'bold'
                  }}
                >
                  立即注册
                </Button>
                <Button
                  size="large"
                  onClick={() => navigate('/login')}
                  style={{ 
                    border: '2px solid white', 
                    color: 'white', 
                    background: 'transparent',
                    height: '48px',
                    padding: '0 32px',
                    fontSize: '16px',
                    fontWeight: 'bold'
                  }}
                >
                  登录
                </Button>
              </>
            )}
          </Space>
        </div>
      </section>


      {/* Features Section */}
      <section style={{ padding: '80px 0', background: 'white' }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 16px' }}>
          <div style={{ textAlign: 'center', marginBottom: '64px' }}>
            <Title level={2} style={{ fontSize: '2.5rem', marginBottom: '16px', color: '#1f2937' }}>
              为什么选择我们
            </Title>
            <Paragraph style={{ fontSize: '1.125rem', color: '#6b7280', maxWidth: '600px', margin: '0 auto' }}>
              结合 RAG 检索增强生成与大型语言模型，基于日照市旅游知识库，
              为您提供准确、专业的景点问答与导航服务。
            </Paragraph>
          </div>

          <Row gutter={[32, 32]} justify="center" style={{ maxWidth: '1200px', margin: '0 auto' }}>
            {features.map((feature, index) => (
              <Col 
                xs={24} 
                sm={24} 
                md={8} 
                lg={8} 
                xl={8}
                key={index}
                style={{
                  display: 'flex',
                  justifyContent: 'center'
                }}
              >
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
                    maxWidth: '360px'
                  }}
                  bodyStyle={{ padding: '32px 24px' }}
                >
                  <div style={{ marginBottom: '24px' }}>{feature.icon}</div>
                  <Title level={4} style={{ marginBottom: '16px', color: '#1f2937' }}>
                    {feature.title}
                  </Title>
                  <Paragraph style={{ color: '#6b7280', margin: 0 }}>
                    {feature.description}
                  </Paragraph>
                </Card>
              </Col>
            ))}
          </Row>
        </div>
      </section>

      {/* CTA Section */}
      <section style={{ 
        background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        padding: '80px 0',
        color: 'white',
        textAlign: 'center'
      }}>
        <div style={{ maxWidth: '896px', margin: '0 auto', padding: '0 16px' }}>
          <Title level={2} style={{ color: 'white', marginBottom: '24px', fontSize: '2.5rem' }}>
            准备探索日照旅游？
          </Title>
          <Paragraph style={{ fontSize: '1.125rem', color: 'rgba(255,255,255,0.9)', marginBottom: '32px' }}>
            立即注册登录，体验日照市旅游景点智能问答服务。
          </Paragraph>
          {!isAuthenticated && (
            <Button
              type="primary"
              size="large"
              onClick={() => navigate('/register')}
              style={{ 
                background: 'white', 
                color: '#f5576c', 
                border: 'none',
                height: '48px',
                padding: '0 32px',
                fontSize: '16px',
                fontWeight: 'bold'
              }}
            >
              免费注册
            </Button>
          )}
        </div>
      </section>
    </div>
  );
};

export default Home;
