import { useState } from 'react';
import Overview from './pages/Overview';
import Orders from './pages/Orders';
import Products from './pages/Products';
import Live from './pages/Live';
import Marketing from './pages/Marketing';
import Analytics from './pages/Analytics';
import FlashSale from './pages/FlashSale';
import Finance from './pages/Finance';
import Ratings from './pages/Ratings';
import { useApi } from './components/ui';

const I = {
  grid: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>,
  bag: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>,
  box: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 8V7l-9-4-9 4v1l9 4 9-4Z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/></svg>,
  live: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 21h8M12 17v4M5 3h14a1 1 0 0 1 1 1v9a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V4a1 1 0 0 1 1-1Z"/></svg>,
  send: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m3 11 18-8-8 18-2.5-7.5L3 11Z"/></svg>,
  chart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 5-6"/></svg>,
  clock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>,
  wallet: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>,
  star: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 17.8 5.8 21 7 14.1 2 9.3l6.9-1L12 2l3.1 6.3 6.9 1-5 4.8 1.2 6.9Z"/></svg>,
};

const NAV = [
  { group: 'Vận hành' },
  { id: 'overview', label: 'Tổng quan', icon: I.grid, page: Overview },
  { id: 'orders', label: 'Đơn hàng', icon: I.bag, page: Orders, badge: 'orders' },
  { id: 'products', label: 'Sản phẩm', icon: I.box, page: Products },
  { id: 'live', label: 'Shopee Live', icon: I.live, page: Live },
  { group: 'Tăng trưởng' },
  { id: 'marketing', label: 'Kênh Marketing', icon: I.send, page: Marketing },
  { id: 'analytics', label: 'Phân tích bán hàng', icon: I.chart, page: Analytics },
  { id: 'flash', label: 'Flash Sale', icon: I.clock, page: FlashSale },
  { group: 'Tài chính' },
  { id: 'finance', label: 'Doanh thu & Ví', icon: I.wallet, page: Finance },
  { id: 'ratings', label: 'Đánh giá Shop', icon: I.star, page: Ratings },
];

export default function App() {
  const [pageId, setPageId] = useState('overview');
  const { data: ov } = useApi('/overview?days=7', []);
  const pendingOrders = ov ? (ov.todo.unpaid + ov.todo.readyToShip) : null;
  const Page = NAV.find((n) => n.id === pageId)?.page || Overview;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-mark">S</div>
          <div><b>Seller Hub</b><span>Quản trị bán hàng</span></div>
        </div>
        {NAV.map((n, i) =>
          n.group ? (
            <div key={i} className="nav-label">{n.group}</div>
          ) : (
            <button key={n.id} className={'nav-item' + (pageId === n.id ? ' active' : '')} onClick={() => setPageId(n.id)}>
              {n.icon} {n.label}
              {n.badge === 'orders' && pendingOrders > 0 && <span className="badge">{pendingOrders}</span>}
            </button>
          )
        )}
        <div className="side-foot"><b>Mai Danh</b>Quản trị viên · 8 shop</div>
      </aside>
      <main className="main">
        <div className="topbar">
          <div className="shop-picker">
            <div className="shop-avatar">RJ</div>
            <div>
              <b>Rejuvaskin Official Store</b>
              <small><span className="dot"></span>Shop Mall · Đang hoạt động</small>
            </div>
          </div>
        </div>
        <Page onNavigate={setPageId} />
      </main>
    </div>
  );
}
