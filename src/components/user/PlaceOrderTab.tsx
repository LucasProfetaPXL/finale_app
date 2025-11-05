import React, { useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from '../../utils/uuid';
import { useSigns } from '../../context/SignsContext';
import { uploadImage } from '../../lib/supabase';
import { canUserPlaceBoard, useInventoryRefresh, getUserAvailableBoards, calculateBoardsInUse } from '../../utils/inventoryManager';
import toast from 'react-hot-toast';
import AddressSearch from '../common/AddressSearch';
import { Upload, X, Image as ImageIcon, Info, Download, ChevronDown, MapPin, Camera } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';
import { isAddressInLimburg } from '../../utils/addressValidation';

// Convert mm to pixels (assuming 96 DPI)
const mmToPixels = (mm: number) => Math.round((mm * 96) / 25.4);

// Corrected minimum and maximum dimensions in mm (height x width)
      // const MIN_HEIGHT_MM = 1140;
      // const MIN_WIDTH_MM = 540;
      // const MAX_HEIGHT_MM = 1200;
      // const MAX_WIDTH_MM = 600;
      const MIN_HEIGHT_MM = 10;
      const MIN_WIDTH_MM = 50;
      const MAX_HEIGHT_MM = 11200;
      const MAX_WIDTH_MM = 6100;


// Convert to pixels
const MIN_HEIGHT_PX = mmToPixels(MIN_HEIGHT_MM);
const MIN_WIDTH_PX = mmToPixels(MIN_WIDTH_MM);
const MAX_HEIGHT_PX = mmToPixels(MAX_HEIGHT_MM);
const MAX_WIDTH_PX = mmToPixels(MAX_WIDTH_MM);

// Board types
const BOARD_TYPES = [
  { value: 'lichtbord-batterij', label: 'Lichtbord (batterij)' },
  { value: 'lichtbord-kabel', label: 'Lichtbord (kabel)' }
];

// Board orientation options
const BOARD_ORIENTATIONS = [
  { 
    value: 'above-ballast', 
    label: 'Boven de ballast',
    description: 'Het bord hangt boven de ballast (standaard positie)',
    image: '/Afbeelding van WhatsApp op 2025-06-28 om 12.30.31_56208d5d.jpg'
  },
  { 
    value: 'left-of-ballast', 
    label: 'Links van de ballast',
    description: 'Het bord staat naar links gedraaid van de ballast',
    image: '/Afbeelding van WhatsApp op 2025-06-28 om 12.29.16_d47a47d7.jpg'
  }
];

interface PlacementDetails {
  specificLocation: string;
  orientation: string;
  placementImageFiles: File[];
  placementImagePreviews: string[];
}

interface AddressEntry {
  address: string;
  lat: number;
  lng: number;
  boardType: string;
  imageFile?: File;
  imagePreview?: string;
  placementDetails?: PlacementDetails;
}

function PlaceOrderTab() {
  const { addSign, getAllSignsIncludingHidden } = useSigns();
  const [selectedAddress, setSelectedAddress] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<[number, number] | null>(null);
  const [selectedBoardType, setSelectedBoardType] = useState('lichtbord-batterij');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null); 
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addresses, setAddresses] = useState<AddressEntry[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isValidatingImage, setIsValidatingImage] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [showOrientationTooltip, setShowOrientationTooltip] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [canPlaceBoard, setCanPlaceBoard] = useState(true);
  const [isCheckingInventory, setIsCheckingInventory] = useState(false);
  
  // Placement details state
  const [placementDetails, setPlacementDetails] = useState<PlacementDetails>({
    specificLocation: '',
    orientation: 'above-ballast',
    placementImageFiles: [],
    placementImagePreviews: []
  });

  // Get current user info from session
  const getCurrentUser = () => {
    const sessionData = localStorage.getItem('currentSession');
    if (sessionData) {
      try {
        const session = JSON.parse(sessionData);
        return {
          id: session.userId,
          userId: session.userId,
          username: session.username,
          companyName: session.companyName,
          isAdmin: session.isAdmin,
          isEmployee: session.isEmployee
        };
      } catch (error) {
        console.error('Error parsing session:', error);
        return null;
      }
    }
    return null;
  };

  const currentUser = getCurrentUser();

  // Check inventory availability when component mounts or user changes
  React.useEffect(() => {
    const checkInventoryAvailability = () => {
      if (!currentUser) return;
      
      console.log('🔍 Checking inventory availability for place order...');
      setIsCheckingInventory(true);
      try {
        const canPlace = canUserPlaceBoard(currentUser.id);
        const availableBoards = getUserAvailableBoards(currentUser.id);
        const boardsInUse = calculateBoardsInUse(currentUser.id);
        console.log(`📊 Can place board: ${canPlace}, Available: ${availableBoards}, In use: ${boardsInUse}`);
        setCanPlaceBoard(canPlace);
      } catch (error) {
        console.error('Error checking inventory:', error);
        setCanPlaceBoard(false);
      } finally {
        setIsCheckingInventory(false);
      }
    };
    
    checkInventoryAvailability();
    
    // Listen for inventory updates with more aggressive refresh
    const handleInventoryUpdate = () => {
      console.log('🔄 Inventory update received in place order tab');
      setTimeout(checkInventoryAvailability, 50);
    };
    
    const handleDataUpdate = (event: any) => {
      if (event.detail?.type === 'inventory') {
        console.log('🔄 Data update received in place order tab');
        setTimeout(checkInventoryAvailability, 50);
      }
    };
    
    window.addEventListener('inventoryUpdated', handleInventoryUpdate);
    window.addEventListener('dataUpdated', handleDataUpdate);
    
    return () => {
      window.removeEventListener('inventoryUpdated', handleInventoryUpdate);
      window.removeEventListener('dataUpdated', handleDataUpdate);
    };
  }, [currentUser?.id]);

  // Listen for inventory updates and refresh availability
  useInventoryRefresh(() => {
    if (currentUser) {
      setIsCheckingInventory(true);
      try {
        const canPlace = canUserPlaceBoard(currentUser.id);
        setCanPlaceBoard(canPlace);
      } catch (error) {
        console.error('Error refreshing inventory availability:', error);
        setCanPlaceBoard(false);
      } finally {
        setIsCheckingInventory(false);
      }
    }
  });

  const validateImageDimensions = (file: File): Promise<boolean> => {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      
      img.onload = () => {
        URL.revokeObjectURL(url);
        
        const width = img.naturalWidth;
        const height = img.naturalHeight;
        
        // Check if dimensions are within acceptable range
        const isWidthValid = width >= MIN_WIDTH_PX && width <= MAX_WIDTH_PX;
        const isHeightValid = height >= MIN_HEIGHT_PX && height <= MAX_HEIGHT_PX;
        
        if (!isWidthValid || !isHeightValid) {
          // Convert current dimensions back to mm for error message
          const currentWidthMm = Math.round((width * 25.4) / 96);
          const currentHeightMm = Math.round((height * 25.4) / 96);
          
          setImageError(
            `Afbeelding afmetingen (${currentHeightMm}mm x ${currentWidthMm}mm) zijn niet toegestaan. ` +
            `Vereiste afmetingen: ${MIN_HEIGHT_MM}mm x ${MIN_WIDTH_MM}mm t.e.m. ${MAX_HEIGHT_MM}mm x ${MAX_WIDTH_MM}mm`
          );
          resolve(false);
        } else {
          setImageError(null);
          resolve(true);
        }
      };
      
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setImageError('Kon afbeelding niet laden voor validatie');
        resolve(false);
      };
      
      img.src = url;
    });
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // Clear any previous errors first
      setImageError(null);
      
      // Check file type
      if (!file.type.match('image/jpeg') && !file.type.match('image/png')) {
        setImageError('Alleen JPG of PNG afbeeldingen zijn toegestaan');
        e.target.value = ''; // Reset file input
        return;
      }
      
      setIsValidatingImage(true);
      
      // Validate dimensions
      const isValid = await validateImageDimensions(file);
      
      if (isValid) {
        // Create preview
        const reader = new FileReader();
        reader.onload = (event) => {
          setImagePreview(event.target?.result as string);
        };
        reader.readAsDataURL(file);
        setImage(file);
      } else {
        // Clear the file input
        e.target.value = '';
        setImage(null);
        setImagePreview(null);
      }
      
      setIsValidatingImage(false);
    }
  };

  const handlePlacementImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const currentImages = placementDetails.placementImageFiles.length;
      const maxImages = 3;
      
      if (currentImages + files.length > maxImages) {
        toast.error(`Maximaal ${maxImages} afbeeldingen toegestaan`);
        return;
      }
      
      // Validate file types
      const invalidFiles = files.filter(file => 
        !file.type.match('image/jpeg') && !file.type.match('image/png')
      );
      
      if (invalidFiles.length > 0) {
        toast.error('Alleen JPG of PNG afbeeldingen zijn toegestaan');
        return;
      }
      
      // Create previews
      const newPreviews: string[] = [];
      let processedFiles = 0;
      
      files.forEach(file => {
        const reader = new FileReader();
        reader.onload = (event) => {
          newPreviews.push(event.target?.result as string);
          processedFiles++;
          
          if (processedFiles === files.length) {
            setPlacementDetails(prev => ({
              ...prev,
              placementImageFiles: [...prev.placementImageFiles, ...files],
              placementImagePreviews: [...prev.placementImagePreviews, ...newPreviews]
            }));
          }
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const removePlacementImage = (index: number) => {
    setPlacementDetails(prev => ({
      ...prev,
      placementImageFiles: prev.placementImageFiles.filter((_, i) => i !== index),
      placementImagePreviews: prev.placementImagePreviews.filter((_, i) => i !== index)
    }));
  };

  const handleAddAddress = () => {
    if (!selectedLocation || !selectedAddress) {
      toast.error('Selecteer een adres uit de zoekresultaten');
      return;
    }
    
    // Validate that the address is in Limburg
    if (!isAddressInLimburg(selectedAddress)) {
      toast.error('Alleen adressen in de provincie Limburg (België) zijn toegestaan');
      return;
    }
    
    // Check inventory before adding
    if (!canPlaceBoard) {
      toast.error('U heeft geen beschikbare borden meer. Neem contact op met de admin.');
      return;
    }
    
    if (!image || !imagePreview) {
      setImageError('Een afbeelding is verplicht');
      return;
    }

    // Check if Zomerbord is selected (disabled option)
    setAddresses([...addresses, {
      address: selectedAddress,
      lat: selectedLocation[0],
      lng: selectedLocation[1],
      boardType: selectedBoardType,
      imageFile: image,
      imagePreview: imagePreview,
      placementDetails: { ...placementDetails }
    }]);
    
    // Reset fields
    setSelectedAddress('');
    setSelectedLocation(null);
    setSelectedBoardType('lichtbord-batterij'); // Reset to default
    setImageError(null);
    setPlacementDetails({
      specificLocation: '',
      orientation: 'above-ballast',
      placementImageFiles: [],
      placementImagePreviews: []
    });
    
    toast.success('Adres toegevoegd aan bestelling');
  };

  // Re-check inventory after adding address
  const handleAddAddressWithInventoryCheck = () => {
    handleAddAddress();
    
    // Re-check inventory availability
    if (currentUser) {
      setIsCheckingInventory(true);
      try {
        const canPlace = canUserPlaceBoard(currentUser.id);
        setCanPlaceBoard(canPlace);
      } catch (error) {
        console.error('Error re-checking inventory:', error);
      } finally {
        setIsCheckingInventory(false);
      }
    }
  };

  const handleRemoveAddress = (index: number) => {
    const newAddresses = [...addresses];
    newAddresses.splice(index, 1);
    setAddresses(newAddresses);
  };

  const handleSubmitOrder = async () => {
    if (!currentUser || !currentUser.companyName) {
      toast.error('Gebruikersgegevens niet gevonden');
      return;
    }
    
    if (addresses.length === 0) {
      toast.error('Voeg ten minste één adres toe');
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      // Process each address and upload images
      for (const addr of addresses) {
        let imageUrl: string | undefined;
        let placementImageUrls: string[] = [];
        
        // Upload main sign image
        if (addr.imageFile) {
          try {
            imageUrl = await uploadImage(addr.imageFile, 'signs');
          } catch (error: any) {
            // Check for storage quota exceeded error specifically
            if (error.message && error.message.includes('Storage quota exceeded')) {
              toast.error(error.message);
            } else {
              toast.error(`Fout bij uploaden van afbeelding voor ${addr.address}`);
            }
            setIsSubmitting(false);
            return;
          }
        }
        
        // Upload placement images
        if (addr.placementDetails?.placementImageFiles && addr.placementDetails.placementImageFiles.length > 0) {
          try {
            for (const file of addr.placementDetails.placementImageFiles) {
              const url = await uploadImage(file, 'placement');
              placementImageUrls.push(url);
            }
          } catch (error: any) {
            // Check for storage quota exceeded error specifically
            if (error.message && error.message.includes('Storage quota exceeded')) {
              toast.error(error.message);
            } else {
              toast.error(`Fout bij uploaden van plaatsingsafbeeldingen voor ${addr.address}`);
            }
            setIsSubmitting(false);
            return;
          }
        }
        
        // Create sign with uploaded image URLs
        addSign({
          // CRITICAL: Do NOT provide an id property - let addSign generate a valid UUID
          companyName: currentUser.companyName,
          address: addr.address,
          boardType: addr.boardType,
          lat: addr.lat,
          lng: addr.lng,
          imageUrl: imageUrl,
          status: 'pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          statusHistory: [
            { status: 'pending', date: new Date().toISOString() }
          ],
          placementDetails: addr.placementDetails ? {
            specificLocation: addr.placementDetails.specificLocation,
            orientation: addr.placementDetails.orientation,
            placementImages: placementImageUrls
          } : undefined
        });
      }
      
      // Reset form
      setSelectedAddress('');
      setSelectedLocation(null);
      setSelectedBoardType('lichtbord-batterij');
      setImage(null);
      setImagePreview(null);
      setAddresses([]);
      setPlacementDetails({
        specificLocation: '',
        orientation: 'above-ballast',
        placementImageFiles: [],
        placementImagePreviews: []
      });
      // Reset file input to allow selecting the same file again
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      
      toast.success('Bestelling succesvol geplaatst!');
    } catch (error) {
      toast.error('Er is een fout opgetreden bij het plaatsen van de bestelling');
      console.error('Error submitting order:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6">
      <h2 className="text-xl font-bold mb-4">Plaats Bestelling</h2>
      
      <div className="max-w-2xl mx-auto">
        {/* Form Section */}
        <div className="w-full">
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="text-lg font-semibold mb-4">Bestelgegevens</h3>
            
            <div className="mb-4">
              <label className="form-label">Locatie</label>
              <p className="text-xs text-blue-600 mb-2">
                ⚠️ Alleen adressen in de provincie Limburg (België) zijn toegestaan
              </p>
              <AddressSearch 
                onAddressSelect={(address, lat, lng) => {
                  // Validate address is in Limburg before setting
                  if (!isAddressInLimburg(address)) {
                    toast.error('Dit adres ligt niet in de provincie Limburg (België)');
                    return;
                  }
                  setSelectedAddress(address);
                  setSelectedLocation([lat, lng]);
                }}
              />
            </div>

            {selectedAddress && (
              <div className="mb-4 p-3 bg-gray-50 rounded-md">
                <p className="text-sm font-medium">{selectedAddress}</p>
              </div>
            )}

            {/* Board Type Dropdown */}
            <div className="mb-4">
              <label className="form-label">Bordtype</label>
              <select
                value={selectedBoardType}
                onChange={(e) => setSelectedBoardType(e.target.value)}
                className="form-input"
              >
                {BOARD_TYPES.map(type => (
                  <option 
                    key={type.value} 
                    value={type.value}
                  >
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="mb-4">
              <div className="flex items-center mb-2">
                <label className="form-label mb-0 mr-2">Bord Afbeelding</label>
                <div className="relative">
                  <Info 
                    size={16} 
                    className="text-gray-400 cursor-help"
                    onMouseEnter={() => setShowTooltip(true)}
                    onMouseLeave={() => setShowTooltip(false)}
                  />
                  {showTooltip && (
                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-800 text-white text-xs rounded-md whitespace-nowrap z-10">
                      <div className="text-center">
                        <div>De poster voor het lichtbord zal</div>
                        <div>1140mm x 540mm zijn.</div>
                        <div>Alles hoger zal aan de linker en</div>
                        <div>rechter zijdes worden bijgeknipt.</div>
                      </div>
                      <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-800"></div>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <label className={`flex items-center justify-center w-32 h-32 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${
                  isValidatingImage 
                    ? 'border-blue-300 bg-blue-50' 
                    : imageError 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-300 hover:bg-gray-50'
                }`}>
                  <div className="space-y-1 text-center">
                    {isValidatingImage ? (
                      <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                    ) : (
                      <Upload className={`mx-auto h-8 w-8 ${imageError ? 'text-red-400' : 'text-gray-400'}`} />
                    )}
                    <div className={`text-xs ${imageError ? 'text-red-500' : 'text-gray-500'}`}>
                      {isValidatingImage ? 'Valideren...' : 'JPG of PNG'}
                    </div>
                  </div>
                  <input 
                    ref={fileInputRef}
                    type="file" 
                    className="hidden" 
                    onChange={handleImageChange}
                    accept="image/jpeg,image/png"
                    disabled={isValidatingImage}
                  />
                </label>
                
                {imagePreview && (
                  <div className="relative">
                    <div className="w-32 h-32 border border-gray-300 rounded-lg overflow-hidden">
                      <div 
                        style={{
                          width: '100%',
                          height: '100%',
                          backgroundImage: `url(${imagePreview})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                      ></div>
                    </div>
                    <button 
                      onClick={() => { 
                        setImage(null); 
                        setImagePreview(null); 
                        setImageError(null); 
                        if (fileInputRef.current) {
                          fileInputRef.current.value = '';
                        }
                      }}
                      className="absolute -top-2 -right-2 p-1 bg-white rounded-full border border-gray-300 shadow-sm hover:bg-gray-50"
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>
              <div className="mt-2">
                <p className="text-xs text-gray-500">
                  Vereiste afmetingen: {MIN_HEIGHT_MM}mm x {MIN_WIDTH_MM}mm t.e.m. {MAX_HEIGHT_MM}mm x {MAX_WIDTH_MM}mm
                </p>
                <p className="text-xs text-gray-400">
                  Alleen JPG en PNG bestanden zijn toegestaan
                </p>
              </div>
              {imageError && (
                <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-md">
                  <p className="text-xs text-red-600">{imageError}</p>
                </div>
              )}
            </div>

            {/* Placement Details Section */}
            <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center mb-3">
                <MapPin size={18} className="text-blue-600 mr-2" />
                <h4 className="font-medium text-blue-800">Plaatsingsdetails (Optioneel)</h4>
              </div>
              
              {/* Specific Location */}
              <div className="mb-4">
                <label className="form-label text-sm">Specifieke locatie in de voortuin</label>
                <textarea
                  value={placementDetails.specificLocation}
                  onChange={(e) => setPlacementDetails(prev => ({ ...prev, specificLocation: e.target.value }))}
                  className="form-input text-sm resize-none"
                  rows={2}
                  placeholder="Bijv. 'Links naast de voordeur', 'Bij de oprit', 'Naast de haag'..."
                />
                <p className="text-xs text-gray-500 mt-1">
                  Beschrijf waar het bord moet komen te staan
                </p>
              </div>

              {/* Board Orientation */}
              <div className="mb-4">
                <label className="form-label text-sm">Bordoriëntatie</label>
                <div className="space-y-2">
                  {BOARD_ORIENTATIONS.map(orientation => (
                    <div key={orientation.value} className="relative">
                      <label className="flex items-center p-3 border border-gray-200 rounded-md hover:bg-gray-50 cursor-pointer">
                        <input
                          type="radio"
                          name="orientation"
                          value={orientation.value}
                          checked={placementDetails.orientation === orientation.value}
                          onChange={(e) => setPlacementDetails(prev => ({ ...prev, orientation: e.target.value }))}
                          className="mr-3"
                        />
                        <div className="flex-1">
                          <div className="flex items-center">
                            <span className="font-medium text-sm">{orientation.label}</span>
                            <div className="relative ml-2">
                              <Info 
                                size={14} 
                                className="text-gray-400 cursor-help"
                                onMouseEnter={() => setShowOrientationTooltip(orientation.value)}
                                onMouseLeave={() => setShowOrientationTooltip(null)}
                              />
                              {showOrientationTooltip === orientation.value && (
                                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 p-3 bg-gray-800 text-white text-xs rounded-md z-50 shadow-lg">
                                  <div className="text-center mb-2">
                                    <div className="font-medium text-white mb-1">{orientation.label}</div>
                                    <div className="text-gray-300 text-xs">{orientation.description}</div>
                                  </div>
                                  <div className="w-64 h-90 rounded overflow-hidden border border-gray-600">
                                    <img 
                                      src={orientation.image} 
                                      alt={orientation.label}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-800"></div>
                                </div>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">{orientation.description}</p>
                        </div>
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              {/* Placement Images */}
              <div className="mb-4">
                <label className="form-label text-sm">Plaatsingsafbeeldingen (Max. 3)</label>
                <div className="space-y-3">
                  {/* Upload Area */}
                  <label className="flex items-center justify-center w-full h-24 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
                    <div className="text-center">
                      <Camera className="mx-auto h-6 w-6 text-gray-400 mb-1" />
                      <div className="text-xs text-gray-500">
                        Upload afbeeldingen ({placementDetails.placementImageFiles.length}/3)
                      </div>
                    </div>
                    <input 
                      type="file" 
                      className="hidden" 
                      onChange={handlePlacementImageChange}
                      accept="image/jpeg,image/png"
                      multiple
                      disabled={placementDetails.placementImageFiles.length >= 3}
                    />
                  </label>
                  
                  {/* Image Previews */}
                  {placementDetails.placementImagePreviews.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {placementDetails.placementImagePreviews.map((preview, index) => (
                        <div key={index} className="relative">
                          <div className="w-full h-20 rounded overflow-hidden border border-gray-200">
                            <img 
                              src={preview} 
                              alt={`Plaatsing ${index + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <button 
                            onClick={() => removePlacementImage(index)}
                            className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Upload foto's van de locatie met aanduiding waar het bord moet komen
                </p>
              </div>
            </div>
            
            <button 
              onClick={handleAddAddressWithInventoryCheck}
              disabled={!selectedAddress || !imagePreview || isValidatingImage || !canPlaceBoard || isCheckingInventory}
              className={`btn w-full ${
                !selectedAddress || !imagePreview || isValidatingImage || !canPlaceBoard || isCheckingInventory
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed' 
                  : 'btn-primary'
              }`}
            >
              {isCheckingInventory ? 'Controleren...' :
               isValidatingImage ? 'Valideren...' : 
               !canPlaceBoard ? 'Geen borden beschikbaar' :
               'Adres Toevoegen'}
            </button>
            
            {!canPlaceBoard && !isCheckingInventory && (
              <p className="text-xs text-red-600 mt-2 text-center">
                U heeft geen beschikbare borden meer. Neem contact op met de admin.
              </p>
            )}
          </div>
          
          {/* Added Addresses */}
          {addresses.length > 0 && (
            <div className="mt-4 bg-white p-6 rounded-lg border border-gray-200">
              <h3 className="text-lg font-semibold mb-3">Geselecteerde Adressen</h3>
              
              <div className="space-y-3 max-h-[200px] overflow-y-auto mb-4">
                {addresses.map((addr, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-md">
                    <div className="flex items-center space-x-3">
                      {addr.imagePreview ? (
                        <div className="flex items-center space-x-2">
                          <div className="w-10 h-10 rounded overflow-hidden border border-gray-200">
                            <div 
                              style={{
                                width: '100%',
                                height: '100%',
                                backgroundImage: `url(${addr.imagePreview})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }}
                            ></div>
                          </div>
                        </div>
                      ) : (
                        <div className="w-10 h-10 bg-gray-200 rounded flex items-center justify-center">
                          <ImageIcon size={16} className="text-gray-400" />
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-medium">{addr.address}</p>
                        <p className="text-xs text-gray-500">
                          {BOARD_TYPES.find(type => type.value === addr.boardType)?.label}
                        </p>
                        {addr.placementDetails && (
                          <div className="text-xs text-blue-600 mt-1">
                            {addr.placementDetails.specificLocation && (
                              <div>📍 {addr.placementDetails.specificLocation}</div>
                            )}
                            <div>
                              🔄 {BOARD_ORIENTATIONS.find(o => o.value === addr.placementDetails!.orientation)?.label}
                            </div>
                            {addr.placementDetails.placementImageFiles.length > 0 && (
                              <div>📷 {addr.placementDetails.placementImageFiles.length} afbeelding(en)</div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <button 
                      onClick={() => handleRemoveAddress(index)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
              
              <button 
                onClick={handleSubmitOrder}
                disabled={isSubmitting}
                className={`btn btn-success w-full ${isSubmitting ? 'opacity-75 cursor-wait' : ''}`}
              >
                {isSubmitting ? 'Bestelling Plaatsen...' : 'Bestelling Plaatsen'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PlaceOrderTab;