import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin } from 'lucide-react';
import { isAddressInLimburg } from '../../utils/addressValidation';
import toast from 'react-hot-toast';

interface AddressSearchProps {
  onAddressSelect: (address: string, lat: number, lng: number) => void;
}

interface SearchResult {
  display_name: string;
  lat: string;
  lon: string;
}

function AddressSearch({ onAddressSelect }: AddressSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Handle clicks outside the search component
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    }
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Search for addresses using Nominatim API
  const searchAddresses = async (searchQuery: string) => {
    if (searchQuery.length < 3) {
      setResults([]);
      return;
    }
    
    setIsLoading(true);
    
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery + ' Limburg')}&countrycodes=be&limit=10`,
        { headers: { 'Accept-Language': 'nl' } }
      );
      
      const data = await response.json();
      
      // Filter results to only show Limburg addresses
      const limburgResults = data.filter((result: SearchResult) => 
        isAddressInLimburg(result.display_name)
      );
      
      setResults(limburgResults);
      setShowResults(true);
    } catch (error) {
      console.error('Error searching addresses:', error);
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Debounce search to avoid too many API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query) {
        searchAddresses(query);
      }
    }, 300);
    
    return () => clearTimeout(timer);
  }, [query]);

  const handleResultClick = (result: SearchResult) => {
    // Double-check that the selected address is in Limburg
    if (!isAddressInLimburg(result.display_name)) {
      toast.error('Alleen adressen in de provincie Limburg (België) zijn toegestaan');
      return;
    }
    
    onAddressSelect(
      result.display_name,
      parseFloat(result.lat),
      parseFloat(result.lon)
    );
    setQuery(result.display_name);
    setShowResults(false);
  };

  return (
    <div ref={searchRef} className="relative">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Zoek naar een adres in België"
          className="form-input pl-9"
          onFocus={() => query.length >= 3 && setShowResults(true)}
          title="Zoek alleen naar adressen in de provincie Limburg, België"
        />
        {isLoading && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-primary-blue border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}
      </div>
      
      {showResults && results.length > 0 && (
        <div className="absolute z-10 mt-1 w-full bg-white shadow-lg rounded-md border border-gray-200 max-h-60 overflow-y-auto">
          {results.map((result, index) => (
            <div
              key={index}
              className="px-4 py-2 hover:bg-gray-100 cursor-pointer flex items-start"
              onClick={() => handleResultClick(result)}
            >
              <MapPin size={16} className="text-gray-400 mt-1 mr-2 flex-shrink-0" />
              <span className="text-sm">{result.display_name}</span>
            </div>
          ))}
        </div>
      )}
      
      {showResults && query.length >= 3 && results.length === 0 && !isLoading && (
        <div className="absolute z-10 mt-1 w-full bg-white shadow-lg rounded-md border border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-500">Geen resultaten gevonden in Limburg. Probeer een andere zoekterm.</p>
          <p className="text-xs text-orange-600 mt-1">Alleen adressen in de provincie Limburg (België) zijn toegestaan</p>
        </div>
      )}
    </div>
  );
}

export default AddressSearch;