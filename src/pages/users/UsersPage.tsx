import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Users, 
  UserPlus, 
  ArrowUpDown,
  Shield,
  ShieldAlert,
  ShieldCheck,
  User,
  Mail,
  Clock,
  MoreVertical,
  Pencil,
  Trash2,
  Eye,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Badge } from '@/src/components/ui/Badge';
import { Skeleton } from '@/src/components/ui/Skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/src/components/ui/DropdownMenu';
import { cn } from '@/src/lib/utils';
import { useAuthStore } from '@/src/stores/authStore';

interface UserApiItem {
  id?: string | number;
  user_id?: string | number;
  user_key?: string | number;
  first_name?: string;
  last_name?: string;
  name?: string;
  full_name?: string;
  user_nm?: string;
  email?: string;
  email_id?: string;
  user_email_id?: string;
  user_mobile_num?: string | number;
  role?: string;
  user_role_id?: string;
  status?: string;
  user_status?: string;
  user_app_status?: string;
  is_active?: boolean;
  created_at?: string;
  joined_at?: string;
  last_login?: string;
  last_logout?: string;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  initials: string;
  role: string;
  status: 'Active' | 'Inactive' | 'Pending';
  joinedAt: string;
  lastLogin: string;
}

const USERS_API_BASE_URL =
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  'https://drb-backend-service.0kwtdyg770jh6.ap-south-1.cs.amazonlightsail.com/api/v1';

const formatDate = (value: unknown) => {
  if (!value || typeof value !== 'string') return 'N/A';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'N/A';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
};

const formatDateTime = (value: unknown) => {
  if (!value || typeof value !== 'string') return 'Never';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Never';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
};

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'U';

const normalizeStatus = (item: UserApiItem): UserRow['status'] => {
  if (typeof item.user_status === 'string') {
    const normalized = item.user_status.toUpperCase();
    if (normalized === 'A') return 'Active';
    if (normalized === 'I') return 'Inactive';
    if (normalized === 'P') return 'Pending';
  }

  if (typeof item.status === 'string') {
    const normalized = item.status.toLowerCase();
    if (normalized === 'active') return 'Active';
    if (normalized === 'pending') return 'Pending';
    if (normalized === 'inactive') return 'Inactive';
  }

  if (typeof item.is_active === 'boolean') {
    return item.is_active ? 'Active' : 'Inactive';
  }

  return 'Pending';
};

const normalizeRole = (item: UserApiItem) => {
  const roleCode = String(item.user_role_id || item.role || '').toUpperCase();
  if (roleCode === 'A' || roleCode === 'ADMIN') return 'Admin';
  if (roleCode === 'M' || roleCode === 'MANAGER') return 'Manager';
  if (roleCode === 'S' || roleCode === 'SUPPORT') return 'Support';
  return 'User';
};

const mapUser = (item: UserApiItem): UserRow => {
  const name =
    item.user_nm ||
    item.full_name ||
    item.name ||
    [item.first_name, item.last_name].filter(Boolean).join(' ').trim() ||
    'Unnamed User';

  return {
    id: String(item.user_key ?? item.id ?? item.user_id ?? crypto.randomUUID()),
    name,
    email: item.user_email_id || item.email || item.email_id || 'N/A',
    phone: item.user_mobile_num ? String(item.user_mobile_num) : 'N/A',
    initials: getInitials(name),
    role: normalizeRole(item),
    status: normalizeStatus(item),
    joinedAt: formatDate(item.created_at || item.joined_at),
    lastLogin: formatDateTime(item.last_login || item.last_logout),
  };
};

export default function UsersPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setIsLoading(true);
        setError('');

        const response = await fetch(`${USERS_API_BASE_URL}/users/?skip=0&limit=100`, {
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
        });

        const result = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(result?.detail || result?.message || 'Failed to fetch users');
        }

        const userList = Array.isArray(result?.data?.data)
          ? result.data.data
          : Array.isArray(result?.data)
            ? result.data
            : Array.isArray(result)
              ? result
              : [];

        setUsers(userList.map(mapUser));
      } catch (fetchError) {
        setError(fetchError instanceof Error ? fetchError.message : 'Failed to fetch users');
      } finally {
        setIsLoading(false);
      }
    };

    void fetchUsers();
  }, [accessToken]);

  const filteredUsers = users.filter((user) => {
    const matchesSearch = user.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          user.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'all' || user.role.toLowerCase() === roleFilter.toLowerCase();
    const matchesStatus = statusFilter === 'all' || user.status.toLowerCase() === statusFilter.toLowerCase();
    
    return matchesSearch && matchesRole && matchesStatus;
  });

  const getRoleIcon = (role: string) => {
    const normalized = role.toLowerCase();
    if (normalized === 'admin') return <ShieldAlert className="h-3.5 w-3.5 text-danger-500" />;
    if (normalized === 'manager') return <ShieldCheck className="h-3.5 w-3.5 text-warning-500" />;
    if (normalized === 'support') return <Shield className="h-3.5 w-3.5 text-info-500" />;
    return <User className="h-3.5 w-3.5 text-muted-foreground" />;
  };

  const handlePlaceholderAction = (label: string) => {
    toast.info(`${label} API is not connected yet.`);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Users</h1>
          <Badge variant="secondary" className="text-sm px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground border-transparent">
            {users.length} Total
          </Badge>
        </div>
        <Button className="w-full sm:w-auto shadow-sm" onClick={() => handlePlaceholderAction('Add Member')}>
          <UserPlus className="mr-2 h-4 w-4" /> Add Member
        </Button>
      </div>

      {/* Top Bar: Search & Filters */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-card p-4 rounded-xl border border-border shadow-sm">
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search by name or email..." 
            className="pl-10 bg-muted/50 border-transparent focus:bg-background transition-colors"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Role Filter */}
          <div className="relative flex-1 sm:flex-none min-w-[140px]">
            <select
              className="w-full h-10 pl-3 pr-8 rounded-md border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">All Roles</option>
              {Array.from(new Set(users.map((user) => user.role))).map((role) => (
                <option key={role} value={role.toLowerCase()}>
                  {role}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
              <ArrowUpDown className="h-3 w-3" />
            </div>
          </div>

          {/* Status Filter */}
          <div className="relative flex-1 sm:flex-none min-w-[140px]">
            <select
              className="w-full h-10 pl-3 pr-8 rounded-md border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="inactive">Inactive</option>
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
              <ArrowUpDown className="h-3 w-3" />
            </div>
          </div>
        </div>
      </div>

      {/* Table Area */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        {/* Table Header */}
        <div className="grid grid-cols-12 gap-4 p-4 border-b border-border bg-muted/30 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <div className="col-span-4">User Details</div>
          <div className="col-span-2">Role</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-3">Activity</div>
          <div className="col-span-1 text-right">Actions</div>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="divide-y divide-border/50">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="grid grid-cols-12 gap-4 p-4 items-center h-[72px]">
                <div className="col-span-4 flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                  <div className="space-y-2 w-full">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </div>
                <div className="col-span-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <div className="col-span-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <div className="col-span-3 space-y-2">
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <div className="col-span-1 flex justify-center">
                  <Skeleton className="h-8 w-8 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-24 text-center px-4">
            <div className="h-16 w-16 bg-danger-500/10 rounded-full flex items-center justify-center mb-4">
              <Users className="h-8 w-8 text-danger-500" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">Unable to load users</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm">{error}</p>
            <Button onClick={() => window.location.reload()}>Try Again</Button>
          </div>
        ) : filteredUsers.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center py-24 text-center px-4">
            <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center mb-4">
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">No users found</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm">
              {searchQuery || roleFilter !== 'all' || statusFilter !== 'all'
                ? "We couldn't find any users matching your current filters. Try adjusting them."
                : 'No users were returned by the API.'}
            </p>
            {(searchQuery || roleFilter !== 'all' || statusFilter !== 'all') ? (
              <Button variant="outline" onClick={() => {
                setSearchQuery('');
                setRoleFilter('all');
                setStatusFilter('all');
              }}>
                Clear Filters
              </Button>
            ) : (
              <Button onClick={() => handlePlaceholderAction('Add User')}>
                <UserPlus className="mr-2 h-4 w-4" /> Add User
              </Button>
            )}
          </div>
        ) : (
          /* Data Rows */
          <div className="flex flex-col">
            <AnimatePresence>
              {filteredUsers.map((user, index) => (
                <motion.div
                  key={user.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.05 }}
                  className={cn(
                    "grid grid-cols-12 gap-4 p-4 items-center h-[72px] transition-colors group",
                    "even:bg-muted/20 odd:bg-transparent hover:bg-muted/40"
                  )}
                >
                  {/* User Info */}
                  <div className="col-span-4 flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20 font-semibold text-sm">
                      {user.initials}
                    </div>
                    <div className="flex flex-col truncate">
                      <span className="font-semibold text-sm text-foreground truncate">{user.name}</span>
                      <span className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1 truncate">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span className="truncate">{user.email}</span>
                      </span>
                      <span className="text-[10px] text-muted-foreground mt-0.5 truncate">
                        {user.phone}
                      </span>
                    </div>
                  </div>

                  {/* Role */}
                  <div className="col-span-2 flex items-center">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-muted/50 border border-border text-xs font-medium text-foreground">
                      {getRoleIcon(user.role)}
                      {user.role}
                    </div>
                  </div>

                  {/* Status */}
                  <div className="col-span-2 flex items-center">
                    <Badge 
                      variant={
                        user.status === 'Active' ? 'success' : 
                        user.status === 'Pending' ? 'warning' : 'secondary'
                      }
                      className="px-2 py-0.5 h-6 text-[10px] uppercase tracking-wider"
                    >
                      {user.status}
                    </Badge>
                  </div>

                  {/* Activity */}
                  <div className="col-span-3 flex flex-col">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" /> Last login: {user.lastLogin}
                    </span>
                    <span className="text-[10px] text-muted-foreground mt-0.5 ml-4">
                      Joined {user.joinedAt}
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="col-span-1 flex justify-center">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-full bg-primary/10 text-primary hover:bg-primary/15"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem onClick={() => handlePlaceholderAction('View User')}>
                          <Eye className="mr-2 h-4 w-4 text-primary" />
                          View User
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handlePlaceholderAction('Edit User')}>
                          <Pencil className="mr-2 h-4 w-4 text-primary" />
                          Edit User
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handlePlaceholderAction('Delete User')}
                          className="text-danger-600 focus:text-danger-700"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete User
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

    </div>
  );
}
