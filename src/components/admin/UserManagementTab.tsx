import React, { useState, useEffect } from 'react';
import { Users, Plus, Edit, Trash2, Eye, EyeOff, Building2, UserCheck, Settings, Package, X } from 'lucide-react';
import { encryptData, decryptData, hashPassword } from '../../utils/encryption';
import { v4 as uuidv4 } from '../../utils/uuid';
import { 
  getInventorySettings, 
  setUserExclusiveAllocation, 
  getUserExclusiveAllocation,
  useInventoryRefresh 
} from '../../utils/inventoryManager';
import toast from 'react-hot-toast';

interface UserAccount {
  id: string;
  username: string;
  companyName: string;
  password: string;
  role: 'user' | 'employee';
  parentUserId?: string;
  createdAt: string;
  lastLogin?: string;
  pricingSettings?: PricingSettings;
}

interface PricingSettings {
  useCustomPricing: boolean;
  baseCost: number;
  dailyCost: number;
  boardTypePricing?: Array<{
    boardType: string;
    baseCost: number;
    dailyCost: number;
  }>;
}

const STORAGE_KEY = 'userAccounts_encrypted';

function UserManagementTab() {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [selectedUserForPricing, setSelectedUserForPricing] = useState<UserAccount | null>(null);
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [selectedUserForInventory, setSelectedUserForInventory] = useState<UserAccount | null>(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    companyName: '',
    role: 'user' as 'user' | 'employee'
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inventorySettings, setInventorySettings] = useState<any>(null);

  // Load users from localStorage
  const loadUsers = () => {
    try {
      const savedUsers = localStorage.getItem(STORAGE_KEY);
      if (savedUsers) {
        const encryptedData = JSON.parse(savedUsers);
        const decryptedData = decryptData(encryptedData);
        const parsedUsers = JSON.parse(decryptedData);
        console.log(`✅ Loaded ${parsedUsers.length} users from localStorage`);
        setUsers(parsedUsers);
      } else {
        console.log('ℹ️ No users found in localStorage');
        setUsers([]);
      }
    } catch (error) {
      console.error('❌ Error loading users:', error);
      setUsers([]);
      toast.error('Fout bij laden van gebruikers');
    }
    setIsLoaded(true);
  };

  // Save users to localStorage
  const saveUsers = (updatedUsers: UserAccount[]) => {
    try {
      const dataToEncrypt = JSON.stringify(updatedUsers);
      const encryptedData = encryptData(dataToEncrypt);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(encryptedData));
      console.log(`💾 Saved ${updatedUsers.length} users to localStorage`);
    } catch (error) {
      console.error('❌ Error saving users:', error);
      toast.error('Fout bij opslaan van gebruikers');
    }
  };

  // Load inventory settings
  const loadInventorySettings = () => {
    try {
      const settings = getInventorySettings();
      setInventorySettings(settings);
    } catch (error) {
      console.error('Error loading inventory settings:', error);
    }
  };

  // Load users and inventory on component mount
  useEffect(() => {
    if (!isLoaded) {
      loadUsers();
      loadInventorySettings();
    }
  }, [isLoaded]);

  // Listen for inventory updates
  useInventoryRefresh(() => {
    loadInventorySettings();
  });

  const handleCreateUser = () => {
    if (!formData.username || !formData.password || !formData.companyName) {
      toast.error('Vul alle verplichte velden in');
      return;
    }

    // Check if username already exists
    const existingUser = users.find(user => user.username === formData.username);
    if (existingUser) {
      toast.error('Gebruikersnaam bestaat al');
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      const newUser: UserAccount = {
        id: uuidv4(),
        username: formData.username,
        companyName: formData.companyName,
        password: formData.password,
        role: formData.role,
        createdAt: new Date().toISOString(),
        pricingSettings: {
          useCustomPricing: false,
          baseCost: 220,
          dailyCost: 4,
          boardTypePricing: [
            { boardType: 'lichtbord-batterij', baseCost: 220, dailyCost: 4 },
            { boardType: 'lichtbord-kabel', baseCost: 180, dailyCost: 3 },
            { boardType: 'zomerbord', baseCost: 0, dailyCost: 0 }
          ]
        }
      };

      const updatedUsers = [...users, newUser];
      setUsers(updatedUsers);
      saveUsers(updatedUsers);

      // Reset form
      setFormData({
        username: '',
        password: '',
        companyName: '',
        role: 'user'
      });
      setShowCreateModal(false);
      setEditingUser(null);
      setIsSubmitting(false);

      toast.success(`${formData.role === 'employee' ? 'Werknemer' : 'Klant'} succesvol aangemaakt`);
    }, 800);
  };

  const handleUpdateUser = () => {
    if (!editingUser || !formData.username || !formData.companyName) {
      toast.error('Vul alle verplichte velden in');
      return;
    }

    // Check if username already exists (excluding current user)
    const existingUser = users.find(user => 
      user.username === formData.username && user.id !== editingUser.id
    );
    if (existingUser) {
      toast.error('Gebruikersnaam bestaat al');
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      const updatedUsers = users.map(user => 
        user.id === editingUser.id 
          ? { 
              ...user, 
              username: formData.username,
              companyName: formData.companyName,
              role: formData.role,
              ...(formData.password ? { password: formData.password } : {})
            }
          : user
      );

      setUsers(updatedUsers);
      saveUsers(updatedUsers);

      // Reset form
      setFormData({
        username: '',
        password: '',
        companyName: '',
        role: 'user'
      });
      setShowCreateModal(false);
      setEditingUser(null);
      setIsSubmitting(false);

      toast.success('Gebruiker succesvol bijgewerkt');
    }, 800);
  };

  const handleDeleteUser = (userId: string) => {
    const userToDelete = users.find(user => user.id === userId);
    if (!userToDelete) return;

    if (!confirm(`Weet u zeker dat u ${userToDelete.username} wilt verwijderen?`)) {
      return;
    }

    const updatedUsers = users.filter(user => user.id !== userId);
    setUsers(updatedUsers);
    saveUsers(updatedUsers);

    // Also remove any exclusive allocation for this user
    setUserExclusiveAllocation(userId, 0);

    toast.success('Gebruiker succesvol verwijderd');
  };

  const handleEditUser = (user: UserAccount) => {
    setEditingUser(user);
    setFormData({
      username: user.username,
      password: '', // Don't pre-fill password for security
      companyName: user.companyName,
      role: user.role
    });
    setShowCreateModal(true);
  };

  const handleOpenPricingModal = (user: UserAccount) => {
    setSelectedUserForPricing(user);
    setShowPricingModal(true);
  };

  const handleOpenInventoryModal = (user: UserAccount) => {
    setSelectedUserForInventory(user);
    setShowInventoryModal(true);
  };

  const handleUpdatePricing = (pricingSettings: PricingSettings) => {
    if (!selectedUserForPricing) return;

    const updatedUsers = users.map(user => 
      user.id === selectedUserForPricing.id 
        ? { ...user, pricingSettings }
        : user
    );

    setUsers(updatedUsers);
    saveUsers(updatedUsers);
    setShowPricingModal(false);
    setSelectedUserForPricing(null);

    toast.success('Prijzen succesvol bijgewerkt');
  };

  const resetForm = () => {
    setFormData({
      username: '',
      password: '',
      companyName: '',
      role: 'user'
    });
    setEditingUser(null);
    setShowCreateModal(false);
  };

  // Filter users by role
  const regularUsers = users.filter(user => user.role === 'user');
  const employees = users.filter(user => user.role === 'employee');

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Gebruikersbeheer</h2>
          <p className="text-sm text-gray-500 mt-1">
            {users.length} gebruikers totaal ({regularUsers.length} bedrijven, {employees.length} werknemers)
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn btn-primary flex items-center"
        >
          <Plus size={16} className="mr-2" />
          Nieuwe Gebruiker
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Regular Users */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
          <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-blue-100">
            <h3 className="text-lg font-semibold flex items-center text-blue-800">
              <Building2 size={20} className="mr-2" />
              Bedrijven ({regularUsers.length})
            </h3>
            <p className="text-sm text-blue-600 mt-1">Klanten die borden kunnen bestellen</p>
          </div>
          
          <div className="p-4">
            {regularUsers.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Building2 size={48} className="mx-auto text-gray-300 mb-4" />
                <p>Nog geen bedrijven aangemaakt</p>
                <p className="text-sm mt-2">Klik op "Nieuwe Gebruiker" om te beginnen</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {regularUsers.map(user => (
                  <div key={user.id} className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 transition-colors">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 truncate">{user.companyName}</h4>
                        <p className="text-sm text-gray-600">@{user.username}</p>
                        <div className="flex items-center mt-2 space-x-2 flex-wrap">
                          <span className="badge badge-primary">Bedrijf</span>
                          {user.pricingSettings?.useCustomPricing && (
                            <span className="badge badge-warning">Custom Prijzen</span>
                          )}
                          {getUserExclusiveAllocation(user.id) > 0 && (
                            <span className="badge badge-success">
                              {getUserExclusiveAllocation(user.id)} Exclusieve Borden
                            </span>
                          )}
                        </div>
                        {user.lastLogin && (
                          <p className="text-xs text-gray-500 mt-1">
                            Laatste login: {new Date(user.lastLogin).toLocaleDateString('nl-BE')}
                          </p>
                        )}
                      </div>
                      
                      <div className="flex items-center space-x-1 ml-2">
                        <button
                          onClick={() => handleOpenInventoryModal(user)}
                          className="btn btn-sm btn-secondary flex items-center"
                          title="Exclusieve borden beheren"
                        >
                          <Package size={12} />
                        </button>
                        <button
                          onClick={() => handleOpenPricingModal(user)}
                          className="btn btn-sm btn-secondary flex items-center"
                          title="Prijzen beheren"
                        >
                          <Settings size={12} />
                        </button>
                        <button
                          onClick={() => handleEditUser(user)}
                          className="btn btn-sm btn-secondary flex items-center"
                          title="Bewerken"
                        >
                          <Edit size={12} />
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user.id)}
                          className="btn btn-sm btn-danger flex items-center"
                          title="Verwijderen"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Employees */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
          <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-orange-50 to-orange-100">
            <h3 className="text-lg font-semibold flex items-center text-orange-800">
              <UserCheck size={20} className="mr-2" />
              Werknemers ({employees.length})
            </h3>
            <p className="text-sm text-orange-600 mt-1">Medewerkers die borden plaatsen/ophalen</p>
          </div>
          
          <div className="p-4">
            {employees.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <UserCheck size={48} className="mx-auto text-gray-300 mb-4" />
                <p>Nog geen werknemers aangemaakt</p>
                <p className="text-sm mt-2">Werknemers krijgen automatisch werk toegewezen</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {employees.map(employee => (
                  <div key={employee.id} className="p-4 border border-gray-200 rounded-lg hover:border-orange-300 transition-colors">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 truncate">{employee.username}</h4>
                        <p className="text-sm text-gray-600">{employee.companyName}</p>
                        <div className="flex items-center mt-2">
                          <span className="badge badge-success">Werknemer</span>
                        </div>
                        {employee.lastLogin && (
                          <p className="text-xs text-gray-500 mt-1">
                            Laatste login: {new Date(employee.lastLogin).toLocaleDateString('nl-BE')}
                          </p>
                        )}
                      </div>
                      
                      <div className="flex items-center space-x-1 ml-2">
                        <button
                          onClick={() => handleEditUser(employee)}
                          className="btn btn-sm btn-secondary flex items-center"
                          title="Bewerken"
                        >
                          <Edit size={12} />
                        </button>
                        <button
                          onClick={() => handleDeleteUser(employee.id)}
                          className="btn btn-sm btn-danger flex items-center"
                          title="Verwijderen"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Create/Edit User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="flex justify-between items-center p-4 border-b">
              <h3 className="text-lg font-semibold">
                {editingUser ? 'Gebruiker Bewerken' : 'Nieuwe Gebruiker'}
              </h3>
              <button onClick={resetForm} className="text-gray-500 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="form-label">Gebruikersnaam</label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                    className="form-input"
                    placeholder="Voer gebruikersnaam in"
                  />
                </div>
                
                <div>
                  <label className="form-label">
                    Wachtwoord {editingUser && '(laat leeg om niet te wijzigen)'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                      className="form-input pr-10"
                      placeholder={editingUser ? 'Nieuw wachtwoord (optioneel)' : 'Voer wachtwoord in'}
                      required={!editingUser}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                
                <div>
                  <label className="form-label">Bedrijfsnaam</label>
                  <input
                    type="text"
                    value={formData.companyName}
                    onChange={(e) => setFormData(prev => ({ ...prev, companyName: e.target.value }))}
                    className="form-input"
                    placeholder="Voer bedrijfsnaam in"
                  />
                </div>
                
                <div>
                  <label className="form-label">Rol</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value as 'user' | 'employee' }))}
                    className="form-input"
                  >
                    <option value="user">Bedrijf (Klant)</option>
                    <option value="employee">Werknemer</option>
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    {formData.role === 'user' 
                      ? 'Kan borden bestellen en facturen ontvangen'
                      : 'Krijgt automatisch werk toegewezen voor plaatsing/ophaling'
                    }
                  </p>
                </div>
              </div>
              
              <div className="flex justify-end mt-6 space-x-2">
                <button onClick={resetForm} className="btn btn-secondary">
                  Annuleren
                </button>
                <button 
                  onClick={editingUser ? handleUpdateUser : handleCreateUser}
                  disabled={isSubmitting}
                  className={`btn btn-primary ${isSubmitting ? 'opacity-75 cursor-wait' : ''}`}
                >
                  {isSubmitting ? 'Verwerken...' : editingUser ? 'Bijwerken' : 'Aanmaken'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pricing Modal */}
      {showPricingModal && selectedUserForPricing && (
        <PricingModal
          user={selectedUserForPricing}
          onClose={() => {
            setShowPricingModal(false);
            setSelectedUserForPricing(null);
          }}
          onSave={handleUpdatePricing}
        />
      )}

      {/* Inventory Modal */}
      {showInventoryModal && selectedUserForInventory && (
        <InventoryModal
          user={selectedUserForInventory}
          onClose={() => {
            setShowInventoryModal(false);
            setSelectedUserForInventory(null);
          }}
          onSave={(allocation) => {
            setUserExclusiveAllocation(selectedUserForInventory.id, allocation);
            setShowInventoryModal(false);
            setSelectedUserForInventory(null);
            toast.success('Exclusieve toewijzing bijgewerkt');
          }}
        />
      )}
    </div>
  );
}

// Pricing Modal Component
interface PricingModalProps {
  user: UserAccount;
  onClose: () => void;
  onSave: (pricing: PricingSettings) => void;
}

function PricingModal({ user, onClose, onSave }: PricingModalProps) {
  const [pricingSettings, setPricingSettings] = useState<PricingSettings>(
    user.pricingSettings || {
      useCustomPricing: false,
      baseCost: 220,
      dailyCost: 4,
      boardTypePricing: [
        { boardType: 'lichtbord-batterij', baseCost: 220, dailyCost: 4 },
        { boardType: 'lichtbord-kabel', baseCost: 180, dailyCost: 3 },
        { boardType: 'zomerbord', baseCost: 0, dailyCost: 0 }
      ]
    }
  );

  const handleSave = () => {
    onSave(pricingSettings);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-4 border-b">
          <h3 className="text-lg font-semibold">Prijzen voor {user.companyName}</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6">
          <div className="space-y-6">
            <div className="flex items-center p-4 bg-blue-50 rounded-lg">
              <input
                type="checkbox"
                id="useCustomPricing"
                checked={pricingSettings.useCustomPricing}
                onChange={(e) => setPricingSettings(prev => ({ 
                  ...prev, 
                  useCustomPricing: e.target.checked 
                }))}
                className="mr-3 h-5 w-5 text-blue-600"
              />
              <label htmlFor="useCustomPricing" className="font-medium text-blue-800">
                Gebruik aangepaste prijzen voor deze klant
              </label>
            </div>
            
            {!pricingSettings.useCustomPricing && (
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">
                  Deze klant gebruikt de standaard prijzen:
                </p>
                <ul className="text-sm text-gray-600 mt-2 space-y-1">
                  <li>• Lichtbord (batterij): €220 basis + €4/dag na 30 dagen</li>
                  <li>• Lichtbord (kabel): €180 basis + €3/dag na 30 dagen</li>
                  <li>• Zomerbord: Nog niet gedefinieerd</li>
                </ul>
              </div>
            )}
            
            {pricingSettings.useCustomPricing && (
              <div className="space-y-6">
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <h4 className="font-medium text-yellow-800 mb-3">Algemene Prijzen (Fallback)</h4>
                  <p className="text-sm text-yellow-700 mb-3">
                    Deze prijzen worden gebruikt als er geen specifieke bordtype prijzen zijn ingesteld.
                  </p>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="form-label">Basiskosten (€)</label>
                      <input
                        type="number"
                        value={pricingSettings.baseCost}
                        onChange={(e) => setPricingSettings(prev => ({ 
                          ...prev, 
                          baseCost: parseFloat(e.target.value) || 0 
                        }))}
                        className="form-input"
                        min="0"
                        step="0.01"
                      />
                      <p className="text-xs text-gray-500 mt-1">Voor de eerste 30 dagen</p>
                    </div>
                    
                    <div>
                      <label className="form-label">Dagkosten (€)</label>
                      <input
                        type="number"
                        value={pricingSettings.dailyCost}
                        onChange={(e) => setPricingSettings(prev => ({ 
                          ...prev, 
                          dailyCost: parseFloat(e.target.value) || 0 
                        }))}
                        className="form-input"
                        min="0"
                        step="0.01"
                      />
                      <p className="text-xs text-gray-500 mt-1">Per dag na 30 dagen</p>
                    </div>
                  </div>
                </div>
                
                <div>
                  <h4 className="font-medium mb-4">Prijzen per Bordtype</h4>
                  <div className="space-y-4">
                    {pricingSettings.boardTypePricing?.map((boardPricing, index) => (
                      <div key={boardPricing.boardType} className="p-4 border border-gray-200 rounded-lg">
                        <h5 className="font-medium text-sm mb-3 text-gray-800">
                          {boardPricing.boardType === 'lichtbord-batterij' ? '🔋 Lichtbord (batterij)' :
                           boardPricing.boardType === 'lichtbord-kabel' ? '🔌 Lichtbord (kabel)' :
                           boardPricing.boardType === 'zomerbord' ? '☀️ Zomerbord' :
                           boardPricing.boardType}
                        </h5>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs text-gray-600 font-medium">Basiskosten (€)</label>
                            <input
                              type="number"
                              value={boardPricing.baseCost}
                              onChange={(e) => {
                                const newPricing = [...(pricingSettings.boardTypePricing || [])];
                                newPricing[index] = {
                                  ...newPricing[index],
                                  baseCost: parseFloat(e.target.value) || 0
                                };
                                setPricingSettings(prev => ({ 
                                  ...prev, 
                                  boardTypePricing: newPricing 
                                }));
                              }}
                              className="form-input text-sm"
                              min="0"
                              step="0.01"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-600 font-medium">Dagkosten (€)</label>
                            <input
                              type="number"
                              value={boardPricing.dailyCost}
                              onChange={(e) => {
                                const newPricing = [...(pricingSettings.boardTypePricing || [])];
                                newPricing[index] = {
                                  ...newPricing[index],
                                  dailyCost: parseFloat(e.target.value) || 0
                                };
                                setPricingSettings(prev => ({ 
                                  ...prev, 
                                  boardTypePricing: newPricing 
                                }));
                              }}
                              className="form-input text-sm"
                              min="0"
                              step="0.01"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <div className="flex justify-end space-x-2 p-4 border-t bg-gray-50">
            <button onClick={onClose} className="btn btn-secondary">
              Annuleren
            </button>
            <button onClick={handleSave} className="btn btn-primary">
              Prijzen Opslaan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Inventory Modal Component
interface InventoryModalProps {
  user: UserAccount;
  onClose: () => void;
  onSave: (allocation: number) => void;
}

function InventoryModal({ user, onClose, onSave }: InventoryModalProps) {
  const [exclusiveAllocation, setExclusiveAllocation] = useState(
    getUserExclusiveAllocation(user.id)
  );
  const [inventorySettings, setInventorySettings] = useState(getInventorySettings());

  const handleSave = () => {
    if (exclusiveAllocation < 0) {
      toast.error('Exclusieve toewijzing kan niet negatief zijn');
      return;
    }

    onSave(exclusiveAllocation);
  };

  const currentExclusive = getUserExclusiveAllocation(user.id);
  const totalExclusive = Object.values(inventorySettings.exclusiveAllocations).reduce((sum: number, count: number) => sum + count, 0);
  const availableForAllocation = inventorySettings.totalBoards - totalExclusive + currentExclusive;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4">
        <div className="flex justify-between items-center p-4 border-b">
          <h3 className="text-lg font-semibold">Exclusieve Borden voor {user.companyName}</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6">
          <div className="space-y-4">
            <div className="p-4 bg-blue-50 rounded-lg">
              <h4 className="font-medium text-blue-800 mb-2">Huidige Situatie</h4>
              <div className="text-sm text-blue-700 space-y-1">
                <div>Totaal borden in systeem: <span className="font-medium">{inventorySettings.totalBoards}</span></div>
                <div>Totaal exclusief toegewezen: <span className="font-medium">{totalExclusive}</span></div>
                <div>Beschikbaar voor toewijzing: <span className="font-medium">{availableForAllocation}</span></div>
                <div>Huidige toewijzing voor deze klant: <span className="font-medium">{currentExclusive}</span></div>
              </div>
            </div>

            <div>
              <label className="form-label">Exclusieve Toewijzing</label>
              <input
                type="number"
                value={exclusiveAllocation}
                onChange={(e) => setExclusiveAllocation(parseInt(e.target.value) || 0)}
                className="form-input"
                min="0"
                max={availableForAllocation}
              />
              <p className="text-xs text-gray-500 mt-1">
                Aantal borden exclusief voor deze klant (0 = toegang tot gedeelde pool)
              </p>
            </div>

            {exclusiveAllocation > availableForAllocation && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-700">
                  ⚠️ Niet genoeg borden beschikbaar. Maximum: {availableForAllocation}
                </p>
              </div>
            )}

            <div className="p-4 bg-gray-50 rounded-lg">
              <h5 className="font-medium text-gray-800 mb-2">Uitleg</h5>
              <div className="text-sm text-gray-600 space-y-1">
                <div>• <strong>0 borden:</strong> Toegang tot gedeelde pool</div>
                <div>• <strong>&gt;0 borden:</strong> Exclusieve toegang tot dit aantal</div>
                <div>• Exclusieve gebruikers kunnen geen borden uit de gedeelde pool gebruiken</div>
              </div>
            </div>
          </div>
          
          <div className="flex justify-end space-x-2 mt-6">
            <button onClick={onClose} className="btn btn-secondary">
              Annuleren
            </button>
            <button 
              onClick={handleSave}
              disabled={exclusiveAllocation > availableForAllocation}
              className={`btn btn-primary ${
                exclusiveAllocation > availableForAllocation ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              Toewijzing Opslaan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UserManagementTab;