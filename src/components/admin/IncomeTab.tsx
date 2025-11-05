import React, { useState } from 'react';
import { useInvoices } from '../../context/InvoiceContext';
import { useSigns } from '../../context/SignsContext';
import { Search, Download, FolderOpen, ChevronLeft } from 'lucide-react';
import { formatAddress } from '../../utils/addressFormatter.tsx';
import toast from 'react-hot-toast';
import { generateInvoicePDF } from '../../lib/pdf';

function IncomeTab() {
  const { getAllInvoices } = useInvoices();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  
  // Get all invoices for admin view
  const allInvoices = getAllInvoices();
  
  // Group invoices by year and month
  const invoicesByYear = allInvoices.reduce((acc, invoice) => {
    const year = new Date(invoice.createdAt).getFullYear().toString();
    const month = new Date(invoice.createdAt).getMonth() + 1; // 1-12
    const monthKey = String(month).padStart(2, '0'); // 01-12
    
    if (!acc[year]) {
      acc[year] = {};
    }
    if (!acc[year][monthKey]) {
      acc[year][monthKey] = [];
    }
    
    acc[year][monthKey].push(invoice);
    return acc;
  }, {} as Record<string, Record<string, any[]>>);

  // Sort years (newest first)
  const years = Object.keys(invoicesByYear).sort((a, b) => parseInt(b) - parseInt(a));

  // Month names in Dutch
  const monthNames = [
    'Januari', 'Februari', 'Maart', 'April', 'Mei', 'Juni',
    'Juli', 'Augustus', 'September', 'Oktober', 'November', 'December'
  ];

  const handleDownloadInvoice = async (invoice: any) => {
    try {
      const pdfDoc = await generateInvoicePDF(invoice);
      pdfDoc.save(`Factuur_${invoice.invoiceNumber || invoice.id.substring(0, 8)}.pdf`);
      toast.success('Factuur download gestart');
    } catch (error) {
      console.error('Error downloading invoice:', error);
      toast.error('Fout bij downloaden van factuur');
    }
  };

  // Filter invoices for selected month
  const getFilteredInvoicesForMonth = () => {
    if (!selectedYear || !selectedMonth) return [];
    
    const monthInvoices = invoicesByYear[selectedYear]?.[selectedMonth] || [];
    
    if (!searchQuery) return monthInvoices;
    
    const query = searchQuery.toLowerCase();
    return monthInvoices.filter(invoice =>
      invoice.companyName.toLowerCase().includes(query) ||
      invoice.address.toLowerCase().includes(query) ||
      invoice.billingDetails.name.toLowerCase().includes(query) ||
      (invoice.invoiceNumber && invoice.invoiceNumber.toLowerCase().includes(query))
    );
  };

  // Calculate totals
  const calculateYearTotal = (year: string) => {
    const yearData = invoicesByYear[year];
    return Object.values(yearData).flat().reduce((sum, invoice) => sum + (invoice.totalAmountDue || invoice.amount), 0);
  };

  const calculateMonthTotal = (year: string, month: string) => {
    const monthInvoices = invoicesByYear[year]?.[month] || [];
    return monthInvoices.reduce((sum, invoice) => sum + (invoice.totalAmountDue || invoice.amount), 0);
  };

  // Render year overview
  if (!selectedYear) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-bold mb-4">Inkomstenbeheer</h2>
        
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="p-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold">Inkomsten per Jaar</h3>
            <p className="text-sm text-gray-500">Overzicht van alle facturen gegroepeerd per jaar</p>
          </div>
          
          <div className="p-4">
            {years.length === 0 ? (
              <div className="text-center py-10 text-gray-500">
                <p>Nog geen facturen beschikbaar</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {years.map(year => {
                  const yearTotal = calculateYearTotal(year);
                  const monthCount = Object.keys(invoicesByYear[year]).length;
                  const invoiceCount = Object.values(invoicesByYear[year]).flat().length;
                  const paidAmount = Object.values(invoicesByYear[year]).flat()
                    .filter(inv => inv.status === 'paid')
                    .reduce((sum, inv) => sum + (inv.totalAmountDue || inv.amount), 0);
                  
                  return (
                    <div
                      key={year}
                      onClick={() => setSelectedYear(year)}
                      className="bg-white border border-gray-200 rounded-lg p-6 hover:border-primary-blue cursor-pointer transition-colors"
                    >
                      <div className="flex items-center mb-3">
                        <FolderOpen size={24} className="text-primary-blue mr-3" />
                        <h5 className="text-lg font-semibold">{year}</h5>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Maanden:</span>
                          <span className="font-medium">{monthCount}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Facturen:</span>
                          <span className="font-medium">{invoiceCount}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Totaal:</span>
                          <span className="font-medium text-primary-blue">€{yearTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Betaald:</span>
                          <span className="font-medium text-green-600">€{paidAmount.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Openstaand:</span>
                          <span className="font-medium text-orange-600">€{(yearTotal - paidAmount).toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Render month overview for selected year
  if (selectedYear && !selectedMonth) {
    const yearData = invoicesByYear[selectedYear];
    const months = Object.keys(yearData).sort((a, b) => parseInt(b) - parseInt(a)); // Newest first
    
    return (
      <div className="p-6">
        <h2 className="text-xl font-bold mb-4">Inkomstenbeheer</h2>
        
        <div className="bg-white rounded-lg border border-gray-200">
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center mb-2">
              <button
                onClick={() => setSelectedYear('')}
                className="btn btn-secondary mr-4 flex items-center"
              >
                <ChevronLeft size={16} className="mr-1" />
                Terug naar jaren
              </button>
              <h3 className="text-lg font-semibold">Inkomsten {selectedYear}</h3>
            </div>
            <p className="text-sm text-gray-500">Maandelijkse inkomsten voor {selectedYear}</p>
          </div>
          
          <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {months.map(month => {
                const monthTotal = calculateMonthTotal(selectedYear, month);
                const monthInvoices = yearData[month];
                const monthName = monthNames[parseInt(month) - 1];
                const paidAmount = monthInvoices.filter(inv => inv.status === 'paid')
                  .reduce((sum, inv) => sum + (inv.totalAmountDue || inv.amount), 0);
                
                return (
                  <div
                    key={month}
                    onClick={() => setSelectedMonth(month)}
                    className="bg-white border border-gray-200 rounded-lg p-6 hover:border-primary-blue cursor-pointer transition-colors"
                  >
                    <div className="flex items-center mb-3">
                      <FolderOpen size={20} className="text-primary-blue mr-3" />
                      <h5 className="text-md font-semibold">{monthName}</h5>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Facturen:</span>
                        <span className="font-medium">{monthInvoices.length}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Totaal:</span>
                        <span className="font-medium text-primary-blue">€{monthTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Betaald:</span>
                        <span className="font-medium text-green-600">€{paidAmount.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Openstaand:</span>
                        <span className="font-medium text-orange-600">€{(monthTotal - paidAmount).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render invoice details for selected month
  const filteredInvoices = getFilteredInvoicesForMonth();
  const monthName = monthNames[parseInt(selectedMonth) - 1];
  const monthTotal = calculateMonthTotal(selectedYear, selectedMonth);

  return (
    <div className="p-6">
      <h2 className="text-xl font-bold mb-4">Inkomstenbeheer</h2>
      
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center">
              <button
                onClick={() => setSelectedMonth('')}
                className="btn btn-secondary mr-4 flex items-center"
              >
                <ChevronLeft size={16} className="mr-1" />
                Terug naar maanden
              </button>
              <h3 className="text-lg font-semibold">{monthName} {selectedYear}</h3>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Zoek facturen..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 py-2 pr-3 border border-gray-300 rounded-md text-sm w-48"
                />
              </div>
              
              <div className="bg-gray-50 px-4 py-2 rounded-md">
                <span className="text-sm text-gray-500 mr-2">Totaal:</span>
                <span className="font-medium text-primary-blue">€{monthTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>
          <p className="text-sm text-gray-500">{filteredInvoices.length} facturen in {monthName} {selectedYear}</p>
        </div>
        
        <div className="p-4">
          {filteredInvoices.length === 0 ? (
            <div className="text-center py-10 text-gray-500">
              <p>Geen facturen gevonden voor {monthName} {selectedYear}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Factuurnummer
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Klant & Details
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Periode & Borden
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Bedrag
                    </th>
                    <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Acties
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredInvoices.map(invoice => (
                    <tr key={invoice.id}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900">
                          {invoice.invoiceNumber || invoice.id.substring(0, 8)}
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(invoice.createdAt).toLocaleDateString('nl-BE')}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{invoice.billingDetails.name}</div>
                        <div className="text-sm text-gray-500">{invoice.billingDetails.email}</div>
                        <div className="text-xs text-gray-500">{invoice.billingDetails.vatNumber}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">
                          {invoice.invoicePeriod ? `Periode ${invoice.invoicePeriod}` : 'Eenmalige factuur'}
                        </div>
                        <div className="text-sm text-gray-500">
                          {invoice.signDetails ? 
                            `${invoice.signDetails.length} borden, ${invoice.days} dagen` : 
                            `${invoice.days} dagen`
                          }
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">
                          €{(invoice.totalAmountDue || invoice.amount).toFixed(2)}
                        </div>
                        <span className={`status-badge ${
                          invoice.status === 'paid' ? 'status-paid' : 'status-invoiced'
                        }`}>
                          {invoice.status === 'paid' ? 'Betaald' : 'Onbetaald'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <button
                          onClick={() => handleDownloadInvoice(invoice)}
                          className="btn btn-sm btn-secondary flex items-center"
                        >
                          <Download size={14} className="mr-1" />
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default IncomeTab;