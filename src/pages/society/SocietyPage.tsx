import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowUpDown,
  Building2,
  CalendarDays,
  MapPin,
  MoreVertical,
  Plus,
  Search,
  Users,
  Mail,
  Pencil,
  LayoutGrid,
  Trash2,
} from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Badge } from '@/src/components/ui/Badge';
import { Skeleton } from '@/src/components/ui/Skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/DropdownMenu';
import { cn } from '@/src/lib/utils';
import { useAuthStore } from '@/src/stores/authStore';

interface Society {
  id: string;
  name: string;
  address: string;
  totalFlats: number;
  usersCount: number;
  staffCount: number;
  amenities: string[];
  enrollDate: string;
  startDate: string;
  endDate: string;
  status: 'BASIC' | 'FREE';
  raw: SocietyApiItem;
}

interface SocietyApiItem {
  soc_key?: string | number;
  full_nm?: string;
  short_nm?: string;
  subs_type?: string;
  tot_flat_cnt?: number | string;
  add_line_1?: string;
  add_line_2?: string;
  landmark?: string;
  city?: string;
  cty?: string;
  soc_enroll_dt?: string;
  eff_frm_dt?: string;
  eff_to_dt?: string;
  user_count?: number | string;
  staff?: number | string;
  amenities?: string[];
}

const SOCIETY_API_BASE_URL =
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  'https://drb-backend-service.0kwtdyg770jh6.ap-south-1.cs.amazonlightsail.com/api/v1';

const toNumber = (value: unknown) => {
  const parsed = Number(value);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const formatDate = (value: unknown) => {
  if (!value || typeof value !== 'string') return 'N/A';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
};

const mapSociety = (item: SocietyApiItem): Society => ({
  id: String(item.soc_key ?? crypto.randomUUID()),
  name: item.full_nm ?? item.short_nm ?? 'Unnamed Society',
  address:
    [item.add_line_1, item.add_line_2, item.landmark, item.city ?? item.cty]
      .filter(Boolean)
      .join(', ') || 'N/A',
  totalFlats: toNumber(item.tot_flat_cnt),
  usersCount: toNumber(item.user_count),
  staffCount: toNumber(item.staff),
  amenities: Array.isArray(item.amenities) ? item.amenities : [],
  enrollDate: formatDate(item.soc_enroll_dt),
  startDate: formatDate(item.eff_frm_dt),
  endDate: formatDate(item.eff_to_dt),
  status: String(item.subs_type).toUpperCase() === 'FREE' ? 'FREE' : 'BASIC',
  raw: item,
});

export default function SocietyPage() {
  const navigate = useNavigate();
  const accessToken = useAuthStore((state) => state.accessToken);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [societies, setSocieties] = useState<Society[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');

  useEffect(() => {
    const fetchSocieties = async () => {
      try {
        setIsLoading(true);
        setError('');

        const response = await fetch(`${SOCIETY_API_BASE_URL}/societies/?page=1&per_page=10`, {
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.detail || 'Failed to fetch societies');
        }

        const societyList = Array.isArray(data?.data?.data)
          ? data.data.data
          : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data)
              ? data
              : [];

        setSocieties(societyList.map(mapSociety));
      } catch (fetchError) {
        setError(fetchError instanceof Error ? fetchError.message : 'Failed to fetch societies');
      } finally {
        setIsLoading(false);
      }
    };

    void fetchSocieties();
  }, [accessToken]);

  const filteredSocieties = societies
    .filter((soc) => {
      const matchesSearch =
        soc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        soc.address.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || soc.status === statusFilter;
      const matchesCity =
        cityFilter === 'all' || soc.address.toLowerCase().includes(cityFilter.toLowerCase());
      return matchesSearch && matchesStatus && matchesCity;
    })
    .sort((a, b) => {
      if (sortBy === 'flats') return b.totalFlats - a.totalFlats;
      if (sortBy === 'users') return b.usersCount - a.usersCount;
      return a.name.localeCompare(b.name);
    });

  const handleShowAmenities = (society: Society) => {
    navigate(`/amenities/facilities/${society.id}`, {
      state: { societyName: society.name },
    });
  };

  const handlePlaceholderAction = (label: string) => {
    toast.info(`${label} will be available soon.`);
  };

  const handleGetFlats = (society: Society) => {
    navigate(`/homes/${society.id}/flats`, {
      state: { societyName: society.name },
    });
  };

  const handleEditSociety = (society: Society) => {
    navigate(`/registration/edit-society/${society.id}`, {
      state: { society: society.raw, societyName: society.name },
    });
  };

  const handleDeleteSociety = async (society: Society) => {
    const confirmed = window.confirm(`Delete ${society.name}? This action cannot be undone.`);
    if (!confirmed) return;

    try {
      const response = await fetch(`${SOCIETY_API_BASE_URL}/societies/${society.id}/`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.detail || result?.message || 'Failed to delete society');
      }

      setSocieties((current) => current.filter((item) => item.id !== society.id));
      toast.success('Society deleted successfully!');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to delete society');
    }
  };

  const uniqueCities = Array.from(
    new Set(
      societies.map((society) => {
        const addressParts = society.address.split(',').map((part) => part.trim()).filter(Boolean);
        return addressParts[addressParts.length - 1] || 'N/A';
      }),
    ),
  );

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Societies</h1>
          <p className="text-muted-foreground mt-1">Manage and monitor all registered societies across regions.</p>
        </div>
        <Button onClick={() => navigate('/registration')} className="w-full sm:w-auto shadow-sm">
          <Plus className="mr-2 h-4 w-4" /> Add Society
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-card p-4 rounded-xl border border-border shadow-sm">
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search by society name or address..." 
            className="pl-10 bg-muted/50 border-transparent focus:bg-background transition-colors"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Status Filter */}
          <div className="relative flex-1 sm:flex-none min-w-[120px]">
            <select
              className="w-full h-10 pl-3 pr-8 rounded-md border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Type</option>
              <option value="BASIC">Basic</option>
              <option value="FREE">Free</option>
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
              <ArrowUpDown className="h-3 w-3" />
            </div>
          </div>

          {/* City Filter */}
          <div className="relative flex-1 sm:flex-none min-w-[120px]">
            <select
              className="w-full h-10 pl-3 pr-8 rounded-md border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
            >
              <option value="all">All Cities</option>
              {uniqueCities.map(city => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
              <MapPin className="h-3 w-3" />
            </div>
          </div>

          {/* Sort */}
          <div className="relative flex-1 sm:flex-none min-w-[140px]">
            <select
              className="w-full h-10 pl-3 pr-8 rounded-md border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="name">Sort by Name</option>
              <option value="flats">Sort by Flats</option>
              <option value="users">Sort by Users</option>
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
              <ArrowUpDown className="h-3 w-3" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="grid grid-cols-12 gap-4 p-4 border-b border-border bg-muted/30 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <div className="col-span-3">Society</div>
          <div className="col-span-2">Amenities</div>
          <div className="col-span-2">Dates</div>
          <div className="col-span-2">Users / Flats</div>
          <div className="col-span-1 text-center">Staff</div>
          <div className="col-span-1 text-center">Type</div>
          <div className="col-span-1 text-center">Actions</div>
        </div>

        {isLoading ? (
          <div className="divide-y divide-border/50">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="grid grid-cols-12 gap-4 p-4 items-center h-[76px]">
                <div className="col-span-3 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <div className="col-span-2 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <div className="col-span-2 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <div className="col-span-2 flex gap-2">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <div className="col-span-1 flex justify-center">
                  <Skeleton className="h-4 w-8" />
                </div>
                <div className="col-span-1 flex justify-center">
                  <Skeleton className="h-5 w-16 rounded-full" />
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
              <Building2 className="h-8 w-8 text-danger-500" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">Unable to load societies</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm">{error}</p>
            <Button onClick={() => window.location.reload()}>Try Again</Button>
          </div>
        ) : filteredSocieties.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center px-4">
            <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center mb-4">
              <Building2 className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">No societies found</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm">
              {searchQuery || statusFilter !== 'all' || cityFilter !== 'all' 
                ? "We couldn't find any societies matching your current filters. Try adjusting them."
                : "Get started by adding your first society to the platform."}
            </p>
            {(searchQuery || statusFilter !== 'all' || cityFilter !== 'all') ? (
              <Button variant="outline" onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setCityFilter('all');
              }}>
                Clear Filters
              </Button>
            ) : (
              <Button onClick={() => navigate('/registration')}>
                <Plus className="mr-2 h-4 w-4" /> Add Society
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col">
            <AnimatePresence>
              {filteredSocieties.map((society, index) => (
                <motion.div
                  key={society.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.05 }}
                  className={cn(
                    "grid grid-cols-12 gap-4 p-4 items-center h-[76px] transition-colors group",
                    "even:bg-muted/20 odd:bg-transparent hover:bg-muted/40"
                  )}
                >
                  <div className="col-span-3 flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div className="flex flex-col truncate">
                      <span className="font-semibold text-sm text-foreground truncate">{society.name}</span>
                      <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" /> {society.address}
                      </span>
                    </div>
                  </div>

                  <div className="col-span-2">
                    <div className="flex flex-wrap gap-1">
                      {society.amenities.slice(0, 3).map((amenity) => (
                        <Badge key={amenity} variant="outline" className="text-[10px]">
                          {amenity}
                        </Badge>
                      ))}
                      {society.amenities.length > 3 ? (
                        <Badge variant="info" className="text-[10px]">
                          +{society.amenities.length - 3} more
                        </Badge>
                      ) : null}
                      {society.amenities.length === 0 ? (
                        <span className="text-xs text-muted-foreground">No amenities</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="col-span-2 flex flex-col">
                    <span className="flex items-center gap-1 text-sm font-medium text-foreground">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {society.enrollDate}
                    </span>
                    <span className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                      {society.startDate} to {society.endDate}
                    </span>
                  </div>

                  <div className="col-span-2 flex flex-wrap gap-2 items-center">
                    <Badge variant="info" className="px-2 py-0.5 text-[10px]">
                      {society.usersCount} Users
                    </Badge>
                    <Badge variant="outline" className="px-2 py-0.5 text-[10px]">
                      {society.totalFlats} Flats
                    </Badge>
                  </div>

                  <div className="col-span-1 flex justify-center">
                    <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground bg-muted/50 px-2 py-1 rounded-md border border-border">
                      {society.staffCount}
                    </div>
                  </div>

                  <div className="col-span-1 flex items-center justify-center">
                    <Badge 
                      variant={society.status === 'BASIC' ? 'success' : 'warning'}
                      className="uppercase text-[10px] tracking-wider"
                    >
                      {society.status}
                    </Badge>
                  </div>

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
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => handlePlaceholderAction('Send Mail')}>
                          <Mail className="mr-2 h-4 w-4 text-primary" />
                          Send Mail
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleShowAmenities(society)}>
                          <LayoutGrid className="mr-2 h-4 w-4 text-primary" />
                          Show Amenities
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleEditSociety(society)}>
                          <Pencil className="mr-2 h-4 w-4 text-primary" />
                          Edit Details
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleGetFlats(society)}>
                          <Building2 className="mr-2 h-4 w-4 text-primary" />
                          Get Flats
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => handleDeleteSociety(society)}
                          className="text-danger-600 focus:text-danger-700"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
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
