import { AppBar, Box, Container, Tab, Tabs, Toolbar, Typography } from '@mui/material';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import { Link, Outlet, useLocation } from 'react-router-dom';

const navItems = [
  { label: 'Dashboard', path: '/' },
  { label: 'Resources', path: '/resources' },
  { label: 'Orders', path: '/orders' },
  { label: 'Comparison', path: '/comparison' },
  { label: 'Settings', path: '/settings' },
];

export default function Layout() {
  const location = useLocation();
  const currentIndex = navItems.findIndex((item) => item.path === location.pathname);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar position="static" elevation={1}>
        <Toolbar>
          <LocalShippingIcon sx={{ mr: 1.5 }} />
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 600 }}>
            Fleet Resource Allocation Engine
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.85, display: { xs: 'none', sm: 'block' } }}>
            Bangalore Delivery Fleet
          </Typography>
        </Toolbar>
        <Tabs
          value={currentIndex === -1 ? 0 : currentIndex}
          textColor="inherit"
          indicatorColor="secondary"
          variant="scrollable"
          scrollButtons="auto"
          sx={{ px: 2, bgcolor: 'primary.dark' }}
        >
          {navItems.map((item) => (
            <Tab
              key={item.path}
              label={item.label}
              component={Link}
              to={item.path}
              sx={{ color: 'inherit', opacity: 0.85, '&.Mui-selected': { opacity: 1 } }}
            />
          ))}
        </Tabs>
      </AppBar>
      <Container maxWidth="xl" sx={{ py: 3, flexGrow: 1 }}>
        <Outlet />
      </Container>
    </Box>
  );
}
