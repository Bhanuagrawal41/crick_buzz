import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider } from './context/AuthContext';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MatchCentrePage } from './pages/MatchCentrePage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { SignupPage } from './pages/SignupPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/matches/:id" element={<MatchCentrePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route
              path="/predictions"
              element={
                <PlaceholderPage
                  title="Over Predictions"
                  description="Live over prediction contests will be available in the next phase."
                />
              }
            />
            <Route
              path="/leaderboard"
              element={
                <PlaceholderPage
                  title="Fan Leaderboard"
                  description="Match and season prediction leaderboards will be available in the next phase."
                />
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
