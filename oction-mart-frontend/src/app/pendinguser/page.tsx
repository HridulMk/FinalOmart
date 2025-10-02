'use client';

import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  CircularProgress,
  Alert,
  Container,
  Snackbar
} from '@mui/material';

interface PendingUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  user_type: string;
  phone_number: string;
  street_address: string;
  approval_status: string;
  company_name: string;
  business_name: string;
  business_type: string;
  tax_id: string;
  license_number: string;
  license_issue_date: string;
  license_document: string | null;
  created_at: string;
}

interface ApiResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: PendingUser[];
}

const API_BASE_URL = 'http://127.0.0.1:8000/api';

// Auth helpers
const getAuthToken = (): string | null => {
  if (typeof window !== 'undefined') return localStorage.getItem('accessToken');
  return null;
};

const getAuthHeaders = () => {
  const token = getAuthToken();
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

// API calls
async function fetchPendingUsers(): Promise<ApiResponse> {
  const res = await fetch(`${API_BASE_URL}/admin/users/pending/`, { headers: getAuthHeaders() });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Fetch error ${res.status}: ${text}`);
  }
  return res.json();
}

async function approveUser(userId: number): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/admin/users/${userId}/approve/`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Approve error ${res.status}: ${text}`);
  }
}

async function rejectUser(userId: number): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/admin/users/${userId}/reject/`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Reject error ${res.status}: ${text}`);
  }
}

// Main Component
export default function PendingUsersPage() {
  const [users, setUsers] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [successMessage, setSuccessMessage] = useState('');

  const loadUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchPendingUsers();
      setUsers(data.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleApprove = async (userId: number, username: string) => {
    try {
      setActionLoading(userId);
      setError(null);
      await approveUser(userId);
      setSuccessMessage(`User ${username} approved successfully`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve user');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (userId: number, username: string) => {
    if (!window.confirm(`Are you sure you want to reject user ${username}?`)) return;
    try {
      setActionLoading(userId);
      setError(null);
      await rejectUser(userId);
      setSuccessMessage(`User ${username} rejected successfully`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject user');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" color="primary" component="h1" gutterBottom>
       Manage Pending Users
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
          {error.includes('Unauthorized') && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2">Please ensure you are logged in.</Typography>
              <Button
                variant="contained"
                color="primary"
                onClick={() => window.location.href = '/login'}
                sx={{ mt: 1 }}
              >
                Go to Login
              </Button>
            </Box>
          )}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <TableContainer component={Paper} sx={{ overflowX: 'auto' }}>
            <Table sx={{ minWidth: 650 }} aria-label="pending users table">
              <TableHead>
                <TableRow>
                  <TableCell>ID</TableCell>
                  <TableCell>Username</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell>Business Name</TableCell>
                  <TableCell>License Number</TableCell>
                  <TableCell>Created At</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>{user.id}</TableCell>
                    <TableCell>{user.username}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.phone_number}</TableCell>
                    <TableCell>{user.business_name}</TableCell>
                    <TableCell>{user.license_number}</TableCell>
                    <TableCell>{new Date(user.created_at).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <Button
                        variant="contained"
                        color="success"
                        size="small"
                        onClick={() => handleApprove(user.id, user.username)}
                        sx={{ mr: 1 }}
                        disabled={actionLoading === user.id}
                      >
                        {actionLoading === user.id ? <CircularProgress size={20} /> : 'Approve'}
                      </Button>
                      <Button
                        variant="outlined"
                        color="error"
                        size="small"
                        onClick={() => handleReject(user.id, user.username)}
                        disabled={actionLoading === user.id}
                      >
                        {actionLoading === user.id ? <CircularProgress size={20} /> : 'Reject'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          {users.length === 0 && (
            <Typography variant="body1" sx={{ mt: 2, textAlign: 'center' }}>
              No pending users found.
            </Typography>
          )}
        </>
      )}

      <Snackbar
        open={!!successMessage}
        autoHideDuration={4000}
        onClose={() => setSuccessMessage('')}
        message={successMessage}
      />
    </Container>
  );
}
