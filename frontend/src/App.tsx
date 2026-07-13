import { Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { SupplierDetailPage } from './pages/SupplierDetailPage';
import { ReviewQueuePage } from './pages/ReviewQueuePage';
import { LiveIngestionPage } from './pages/LiveIngestionPage';

function App() {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
        <Route path="/review-queue" element={<ReviewQueuePage />} />
        <Route path="/ingestion" element={<LiveIngestionPage />} />
      </Routes>
    </AppLayout>
  );
}

export default App;
