import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, TrendingUp, DollarSign, Home, Calendar, Phone, Mail, MapPin } from "lucide-react";

export default function Clients() {
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<number | null>(null);

  const { data: clients = [], isLoading } = trpc.clients.matchedList.useQuery();
  const { data: dealHistory = [] } = trpc.clients.dealHistory.useQuery(
    { contactId: selectedClient! },
    { enabled: !!selectedClient }
  );

  const filteredClients = clients.filter((c) =>
    c.contactName?.toLowerCase().includes(search.toLowerCase()) ||
    c.properties?.toLowerCase().includes(search.toLowerCase())
  );

  // Calculate summary stats
  const totalClients = filteredClients.length;
  const totalDeals = filteredClients.reduce((sum, c) => sum + (c.totalDeals || 0), 0);
  const totalVolume = filteredClients.reduce((sum, c) => sum + (Number(c.totalVolume) || 0), 0);
  const avgDealSize = totalDeals > 0 ? totalVolume / totalDeals : 0;

  const formatCurrency = (val: number | null) => {
    if (!val) return "AED 0";
    return `AED ${(val / 1_000_000).toFixed(2)}M`;
  };

  const selectedClientData = selectedClient
    ? clients.find((c) => c.contactId === selectedClient)
    : null;

  return (
    <div className="container py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Network Clients</h1>
        <p className="text-muted-foreground mt-1">
          Clients matched from deal history with sales volume and property details
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
              <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Clients</p>
              <p className="text-2xl font-bold">{totalClients}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
              <Home className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Deals</p>
              <p className="text-2xl font-bold">{totalDeals}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-100 dark:bg-emerald-900 rounded-lg">
              <DollarSign className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Volume</p>
              <p className="text-2xl font-bold">{formatCurrency(totalVolume)}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
              <TrendingUp className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Avg Deal Size</p>
              <p className="text-2xl font-bold">{formatCurrency(avgDealSize)}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search clients by name or property..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Clients Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading clients...</div>
      ) : filteredClients.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-muted-foreground">
            No clients matched yet. Run the client matching algorithm to link deal participants to network contacts.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredClients.map((client) => (
            <Card
              key={client.contactId}
              className="p-4 hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => setSelectedClient(client.contactId)}
            >
              <div className="space-y-3">
                {/* Name & Source */}
                <div>
                  <h3 className="font-semibold text-lg">{client.contactName}</h3>
                  {client.sourceBoard && (
                    <Badge variant="outline" className="mt-1 text-xs">
                      {client.sourceBoard.replace(/_/g, " ")}
                    </Badge>
                  )}
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Deals</p>
                    <p className="font-semibold">{client.totalDeals}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Volume</p>
                    <p className="font-semibold">{formatCurrency(Number(client.totalVolume))}</p>
                  </div>
                </div>

                {/* Contact Info */}
                <div className="space-y-1 text-sm text-muted-foreground">
                  {client.phoneNormalized && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3 h-3" />
                      <span>{client.phoneNormalized}</span>
                    </div>
                  )}
                  {client.emailNormalized && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3 h-3" />
                      <span className="truncate">{client.emailNormalized}</span>
                    </div>
                  )}
                </div>

                {/* Properties */}
                {client.properties && (
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="w-3 h-3 mt-0.5 text-muted-foreground flex-shrink-0" />
                    <p className="text-muted-foreground line-clamp-2">{client.properties}</p>
                  </div>
                )}

                {/* Last Deal */}
                {client.lastDealDate && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="w-3 h-3" />
                    <span>Last deal: {client.lastDealDate}</span>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Client Detail Dialog */}
      <Dialog open={!!selectedClient} onOpenChange={() => setSelectedClient(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{selectedClientData?.contactName}</span>
              {selectedClientData?.tags && (
                <Badge variant="secondary">{selectedClientData.tags}</Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {selectedClientData && (
            <div className="space-y-6">
              {/* Contact Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="font-medium">{selectedClientData.phoneNormalized || "—"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="font-medium truncate">{selectedClientData.emailNormalized || "—"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Deals</p>
                  <p className="font-medium">{selectedClientData.totalDeals}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Volume</p>
                  <p className="font-medium">{formatCurrency(Number(selectedClientData.totalVolume))}</p>
                </div>
              </div>

              {/* Deal History */}
              <div>
                <h4 className="font-semibold mb-3">Deal History</h4>
                <div className="space-y-2">
                  {dealHistory.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No deal history found</p>
                  ) : (
                    dealHistory.map((deal) => (
                      <Card key={deal.id} className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">{deal.propertyCode || "No Code"}</Badge>
                              {deal.transactionYear && deal.transactionMonth && (
                                <span className="text-sm text-muted-foreground">
                                  {deal.transactionMonth} {deal.transactionYear}
                                </span>
                              )}
                            </div>
                            {deal.clientNameInDeal && (
                              <p className="text-sm text-muted-foreground">
                                Client name in deal: {deal.clientNameInDeal}
                              </p>
                            )}
                            {deal.otherParticipants && (
                              <p className="text-xs text-muted-foreground">
                                Other participants: {deal.otherParticipants}
                              </p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="font-semibold">{formatCurrency(deal.sellingPrice)}</p>
                            {deal.totalCommission && (
                              <p className="text-sm text-muted-foreground">
                                Commission: {formatCurrency(deal.totalCommission)}
                              </p>
                            )}
                          </div>
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
