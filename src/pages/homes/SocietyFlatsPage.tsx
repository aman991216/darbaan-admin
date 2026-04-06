import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Home,
  Layers3,
  MoreVertical,
  Pencil,
  Plus,
  Ruler,
  Search,
  Trash2,
} from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Badge } from '@/src/components/ui/Badge';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Card } from '@/src/components/ui/Card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/src/components/ui/DropdownMenu';
import { useAuthStore } from '@/src/stores/authStore';
import { toast } from 'sonner';

interface FlatApiItem {
  flat_key?: string | number;
  soc_key?: string | number;
  flat_flr?: string | number;
  flat_no?: string;
  flat_type?: string;
  flat_tower?: string;
  flat_area_in_sqft?: string | number;
  open_area_in_sqft?: string | number;
}

interface FlatRow {
  id: string;
  floor: string;
  flatNumber: string;
  type: string;
  tower: string;
  area: string;
  openArea: string;
  raw: FlatApiItem;
}

const API_BASE_URL =
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  'https://drb-backend-service.0kwtdyg770jh6.ap-south-1.cs.amazonlightsail.com/api/v1';

const toDisplayValue = (value: unknown, suffix = '') => {
  if (value === null || value === undefined || value === '') return 'N/A';
  return suffix ? `${value}${suffix}` : String(value);
};

const mapFlat = (item: FlatApiItem): FlatRow => ({
  id: String(item.flat_key ?? crypto.randomUUID()),
  floor: toDisplayValue(item.flat_flr),
  flatNumber: toDisplayValue(item.flat_no),
  type: toDisplayValue(item.flat_type),
  tower: toDisplayValue(item.flat_tower),
  area: toDisplayValue(item.flat_area_in_sqft, ' sq ft'),
  openArea: toDisplayValue(item.open_area_in_sqft, ' sq ft'),
  raw: item,
});

export default function SocietyFlatsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { societyId } = useParams();
  const accessToken = useAuthStore((state) => state.accessToken);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [flats, setFlats] = useState<FlatRow[]>([]);

  const locationState = location.state as { societyName?: string } | null;

  const societyName = useMemo(() => {
    return typeof locationState?.societyName === 'string'
      ? locationState.societyName
      : 'Selected Society';
  }, [locationState]);

  useEffect(() => {
    const fetchFlats = async () => {
      if (!societyId) {
        setError('Society not found.');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError('');

        const response = await fetch(
          `${API_BASE_URL}/flats/?soc_key=${societyId}&page_size=1&per_page=50`,
          {
            headers: {
              'Content-Type': 'application/json',
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
          },
        );

        const result = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(result?.detail || result?.message || 'Failed to fetch flats');
        }

        const flatList = Array.isArray(result?.data?.data)
          ? result.data.data
          : Array.isArray(result?.data)
            ? result.data
            : Array.isArray(result)
              ? result
              : [];

        setFlats(flatList.map(mapFlat));
      } catch (fetchError) {
        setError(fetchError instanceof Error ? fetchError.message : 'Failed to fetch flats');
      } finally {
        setIsLoading(false);
      }
    };

    void fetchFlats();
  }, [accessToken, societyId]);

  const filteredFlats = flats.filter((flat) => {
    const query = searchQuery.toLowerCase();
    return (
      flat.flatNumber.toLowerCase().includes(query) ||
      flat.tower.toLowerCase().includes(query) ||
      flat.type.toLowerCase().includes(query) ||
      flat.floor.toLowerCase().includes(query)
    );
  });

  const handleEditFlat = (flat: FlatRow) => {
    navigate(`/registration/edit-flat/${flat.id}`, {
      state: { flat: flat.raw, societyId, societyName },
    });
  };

  const handleDeleteFlat = async (flat: FlatRow) => {
    const confirmed = window.confirm(`Delete flat ${flat.flatNumber}? This action cannot be undone.`);
    if (!confirmed) return;

    try {
      const response = await fetch(
        `https://container-service-1.jgv0f2p99cm9i.ap-south-1.cs.amazonlightsail.com/api/societies/flats/${flat.id}/`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
        },
      );

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.detail || result?.message || 'Failed to delete flat');
      }

      setFlats((current) => current.filter((item) => item.id !== flat.id));
      toast.success('Flat deleted successfully!');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to delete flat');
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary rounded-full text-primary-foreground shadow-lg shadow-primary/20">
            <Building2 size={24} />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">{societyName} Flats</h1>
            <p className="text-muted-foreground mt-1">All flats registered for this society.</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate('/society')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Societies
          </Button>
          <Button
            onClick={() =>
              navigate('/registration/add-flat', {
                state: { societyId, societyName },
              })
            }
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Flat
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-card p-4 rounded-xl border border-border shadow-sm">
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by flat no, tower, type, or floor..."
            className="pl-10 bg-muted/50 border-transparent focus:bg-background transition-colors"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Badge variant="secondary" className="text-sm px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground border-transparent">
          {filteredFlats.length} Flats
        </Badge>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="grid grid-cols-12 gap-4 p-4 border-b border-border bg-muted/30 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <div className="col-span-2">Flat</div>
          <div className="col-span-2">Floor</div>
          <div className="col-span-2">Type</div>
          <div className="col-span-2">Tower</div>
          <div className="col-span-2">Area</div>
          <div className="col-span-1">Open</div>
          <div className="col-span-1 text-center">Actions</div>
        </div>

        {isLoading ? (
          <div className="divide-y divide-border/50">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="grid grid-cols-12 gap-4 p-4 items-center h-[72px]">
                <div className="col-span-2 flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-lg shrink-0" />
                  <div className="space-y-2 w-full">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
                <div className="col-span-2"><Skeleton className="h-4 w-2/3" /></div>
                <div className="col-span-2"><Skeleton className="h-4 w-2/3" /></div>
                <div className="col-span-2"><Skeleton className="h-4 w-2/3" /></div>
                <div className="col-span-2"><Skeleton className="h-4 w-2/3" /></div>
                <div className="col-span-1"><Skeleton className="h-4 w-2/3" /></div>
                <div className="col-span-1"><Skeleton className="h-8 w-8 rounded-full" /></div>
              </div>
            ))}
          </div>
        ) : error ? (
          <Card className="m-6 p-10 text-center">
            <h3 className="text-lg font-semibold text-foreground">Unable to load flats</h3>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          </Card>
        ) : filteredFlats.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center px-4">
            <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center mb-4">
              <Home className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">No flats found</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm">
              {searchQuery
                ? "We couldn't find any flats matching your current search."
                : 'This society does not have any registered flats yet.'}
            </p>
            <Button
              onClick={() =>
                navigate('/registration/add-flat', {
                  state: { societyId, societyName },
                })
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Flat
            </Button>
          </div>
        ) : (
          <div className="flex flex-col">
            {filteredFlats.map((flat) => (
              <div
                key={flat.id}
                className="grid grid-cols-12 gap-4 p-4 items-center min-h-[72px] even:bg-muted/20 odd:bg-transparent hover:bg-muted/40 transition-colors"
              >
                <div className="col-span-2 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
                    <Home className="h-5 w-5" />
                  </div>
                  <div className="flex flex-col truncate">
                    <span className="font-semibold text-sm text-foreground truncate">{flat.flatNumber}</span>
                    <span className="text-xs text-muted-foreground mt-0.5">Registered Flat</span>
                  </div>
                </div>
                <div className="col-span-2 text-sm text-foreground flex items-center gap-2">
                  <Layers3 className="h-4 w-4 text-muted-foreground" />
                  {flat.floor}
                </div>
                <div className="col-span-2 text-sm text-foreground">{flat.type}</div>
                <div className="col-span-2 text-sm text-foreground">{flat.tower}</div>
                <div className="col-span-2 text-sm text-foreground flex items-center gap-2">
                  <Ruler className="h-4 w-4 text-muted-foreground" />
                  {flat.area}
                </div>
                <div className="col-span-1 text-sm text-foreground">{flat.openArea}</div>
                <div className="col-span-1 flex justify-center">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full bg-primary/10 text-primary hover:bg-primary/15">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                      <DropdownMenuItem onClick={() => handleEditFlat(flat)}>
                        <Pencil className="mr-2 h-4 w-4 text-primary" />
                        Edit Flat
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => handleDeleteFlat(flat)}
                        className="text-danger-600 focus:text-danger-700"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete Flat
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
