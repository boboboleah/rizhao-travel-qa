import { Outlet } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Header from './Header';
import Footer from './Footer';
import { useAuthStore } from '../../store/auth.store';
import { ApiService } from '../../services/api.service';

const Layout = () => {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const { isAuthenticated, accessToken, updateUser } = useAuthStore();

  // 登录状态下从服务器同步用户信息（含 role），确保管理员权限变更后刷新页面即可生效
  useEffect(() => {
    if (!isAuthenticated || !accessToken) return;
    ApiService.get<{ id: string; name: string; email: string; role?: string }>('/auth/profile')
      .then((profile) => {
        updateUser({ role: profile.role });
      })
      .catch(() => {});
  }, [isAuthenticated, accessToken, updateUser]);

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      flexDirection: 'column',
      background: '#f9fafb'
    }}>
      {/* 行程规划页面已隐藏，但保留代码以便将来使用 */}
      <Header 
        onToggleChat={undefined} // location.pathname === '/trip-planning' ? handleToggleChat : undefined
        isChatOpen={isChatOpen}
      />
      <main style={{ flex: 1, minHeight: 0 }}>
        <Outlet context={{ isChatOpen, setIsChatOpen }} />
      </main>
      <Footer />
    </div>
  );
};

export default Layout;
