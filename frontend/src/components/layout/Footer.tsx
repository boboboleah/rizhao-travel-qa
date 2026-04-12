import { BRAND_LOGO_URL } from '../../config/brand';

const Footer = () => {
  return (
    <footer style={{ 
      background: '#f8f9fa', 
      color: '#6b7280',
      padding: '20px 0',
      marginTop: 'auto',
      borderTop: '1px solid #e5e7eb'
    }}>
      <div style={{ 
        maxWidth: '1280px', 
        margin: '0 auto', 
        padding: '0 16px',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
      }}>
        <img
          src={BRAND_LOGO_URL}
          alt="海宝·日照海知道"
          width={36}
          height={36}
          style={{ display: 'block', opacity: 0.92 }}
        />
        <p style={{ margin: 0, fontSize: '14px' }}>
          &copy; 2026 海宝·日照海知道问答助手平台. 保留所有权利.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
