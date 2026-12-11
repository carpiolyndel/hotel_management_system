import React, { useState } from 'react';
import './ManageRoomTypes.css';
import './AddRoom.css';

const amenityOptions = [
    { label: 'Free Wi-Fi', checked: true },
    { label: 'Air Conditioning', checked: true },
    { label: 'Mini Bar', checked: true },
    { label: 'Balcony', checked: false },
    { label: 'Smart TV', checked: true },
    { label: 'Room Service', checked: false },
    { label: 'Bathtub', checked: false },
    { label: 'Coffee Maker', checked: false },
];

const roomTypeAmenities = ['Wi-Fi', 'Air Conditioning', 'Mini Bar', 'Smart TV', 'Coffee Maker', 'Room Service'];

function RoomTypeCreateForm({ onCancel, onSaveRoomType }) {
    const [name, setName] = useState('Deluxe Garden Suite');
    const [description, setDescription] = useState('');
    const [price, setPrice] = useState('250.00');
    const [bedType, setBedType] = useState('King Bed');
    const [maxAdults, setMaxAdults] = useState('2');
    const [maxChildren, setMaxChildren] = useState('1');
    const [roomSize, setRoomSize] = useState('');
    const [isActive, setIsActive] = useState(true);
    const [selectedAmenities, setSelectedAmenities] = useState(['Wi-Fi', 'Air Conditioning', 'Smart TV', 'Room Service']);
    const [photoCount, setPhotoCount] = useState(0);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState('');

    function toggleAmenity(amenity) {
        setSelectedAmenities((current) => current.includes(amenity)
            ? current.filter((item) => item !== amenity)
            : [...current, amenity]);
    }

    function saveRoomType(event) {
        event.preventDefault();
        const result = onSaveRoomType({
            id: `room-type-${Date.now()}`,
            name: name.trim(),
            price: Number(price),
            occupancy: `${maxAdults} Adults${Number(maxChildren) ? `, ${maxChildren} Child${Number(maxChildren) === 1 ? '' : 'ren'}` : ''}`,
            rooms: 0,
            description: description.trim() || `${bedType}, ${roomSize} sqm`,
            color: 'blue',
            bedType,
            maxAdults: Number(maxAdults),
            maxChildren: Number(maxChildren),
            roomSize: Number(roomSize),
            isActive,
            amenities: selectedAmenities,
        });
        if (result) {
            setError(result);
            setSaved(false);
            return;
        }
        setError('');
        setSaved(true);
        onCancel?.();
    }

    return (
        <main className="dashboard-content create-roomtype-page">
            <div className="create-roomtype-content">
                <h2 className="create-roomtype-title">Create New Room Type</h2>
                <form className="create-roomtype-form" onSubmit={saveRoomType}>
                    <div className="create-roomtype-form-heading">
                        <label className="create-roomtype-field full-width">Room Type Name
                            <input value={name} onChange={(event) => { setName(event.target.value); setSaved(false); }} placeholder="e.g. Deluxe Garden Suite" required />
                        </label>
                        <label className="create-roomtype-field full-width">Description
                            <textarea value={description} onChange={(event) => { setDescription(event.target.value); setSaved(false); }} placeholder="Provide a detailed description of the room type..." rows="3" />
                        </label>
                    </div>

                    <div className="create-roomtype-field-grid">
                        <label className="create-roomtype-field">Base Price per Night
                            <span className="create-roomtype-price"><span>₱</span><input type="number" min="0" step="0.01" value={price} onChange={(event) => { setPrice(event.target.value); setSaved(false); }} placeholder="0.00" required /></span>
                        </label>
                        <label className="create-roomtype-field">Bed Type
                            <select value={bedType} onChange={(event) => setBedType(event.target.value)}><option>King Bed</option><option>Queen Bed</option><option>Twin Beds</option><option>King Bed + Sofa Bed</option></select>
                        </label>
                        <label className="create-roomtype-field">Max Adults<input type="number" min="1" value={maxAdults} onChange={(event) => setMaxAdults(event.target.value)} required /></label>
                        <label className="create-roomtype-field">Max Children<input type="number" min="0" value={maxChildren} onChange={(event) => setMaxChildren(event.target.value)} required /></label>
                        <label className="create-roomtype-field">Room Size (sqm)<input type="number" min="1" value={roomSize} onChange={(event) => setRoomSize(event.target.value)} placeholder="e.g. 45" required /></label>
                        <label className="create-roomtype-status-field">Status
                            <span className="create-roomtype-toggle-row"><button type="button" role="switch" aria-checked={isActive} aria-label="Room type status" className={`create-roomtype-toggle ${isActive ? 'active' : ''}`} onClick={() => setIsActive(!isActive)}><i /></button><strong>{isActive ? 'Active' : 'Inactive'}</strong></span>
                        </label>
                    </div>

                    <fieldset className="create-roomtype-amenities">
                        <legend>Amenities</legend>
                        <div>
                            {roomTypeAmenities.map((amenity) => (
                                <label className={selectedAmenities.includes(amenity) ? 'checked' : ''} key={amenity}>
                                    <input type="checkbox" checked={selectedAmenities.includes(amenity)} onChange={() => toggleAmenity(amenity)} />{amenity}
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <fieldset className="create-roomtype-photos">
                        <legend>Room Type Photos</legend>
                        <div className="create-roomtype-photo-list">
                            <img className="create-roomtype-sample-photo" src="https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=240&q=80" alt="Sample room interior" />
                            <label className="create-roomtype-add-photo"><input type="file" accept="image/*" multiple onChange={(event) => setPhotoCount(event.target.files.length)} /><span>+</span><small>{photoCount ? `${photoCount} selected` : 'Add Photo'}</small></label>
                        </div>
                    </fieldset>

                    <div className="create-roomtype-actions"><button type="button" onClick={onCancel}>Cancel</button><button type="submit"><span aria-hidden="true">▣</span> Save Room Type</button></div>
                    {error && <p role="alert">{error}</p>}
                </form>
                <section className="create-roomtype-draft"><span aria-hidden="true">↶</span><div><strong>{saved ? 'Saved' : 'Draft Status'}</strong><small>{saved ? 'Changes saved just now' : 'Autosaved just now'}</small></div><button type="button">Preview Entry</button></section>
                {saved && <p className="create-roomtype-saved" role="status">Room type saved.</p>}
            </div>
        </main>
    );
}

function AddRoom({ onCancel, onSaveRoom, onSaveRoomType, roomTypes = [], mode = 'room' }) {
    const [roomNumber, setRoomNumber] = useState('405');
    const [floor, setFloor] = useState('4th Floor');
    const [roomType, setRoomType] = useState(roomTypes[0]?.name || '');
    const [status, setStatus] = useState('Available');
    const [price, setPrice] = useState('250.00');
    const [description, setDescription] = useState('');
    const [images, setImages] = useState([]);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState('');

    function updateImages(fileList) {
        setImages((currentImages) => [...currentImages, ...Array.from(fileList)].slice(0, 6));
    }

    function resetForm() {
        setRoomNumber('');
        setFloor('');
        setRoomType('');
        setStatus('Available');
        setPrice('');
        setDescription('');
        setImages([]);
        setSaved(false);
    }

    function saveRoom(event) {
        event.preventDefault();
        const result = onSaveRoom({
            id: Date.now(),
            number: `Room ${roomNumber}`,
            type: roomType,
            floor,
            status,
            price: `₱${Number(price).toFixed(2)}`,
            description,
        });
        if (result) {
            setError(result);
            setSaved(false);
            return;
        }
        setError('');
        setSaved(true);
        onCancel?.();
    }

    function cancelForm() {
        if (onCancel) {
            onCancel();
            return;
        }
        resetForm();
    }

    if (mode === 'type') {
        return <RoomTypeCreateForm onCancel={onCancel} onSaveRoomType={onSaveRoomType} />;
    }

    return (
        <main className="dashboard-content roomtype-page">
            <div className="roomtype-layout">
                <section className="roomtype-details-panel">
                    <div className="roomtype-heading">
                        <div><h2>Room Details</h2><p>Fill in the information below to create a new room entry.</p></div>
                        <div className="roomtype-heading-actions">
                            <button type="button" className="roomtype-cancel-button" onClick={cancelForm}>Cancel</button>
                            <button type="submit" form="room-details-form" className="roomtype-save-button">Save Room</button>
                        </div>
                    </div>

                    <form id="room-details-form" onSubmit={saveRoom}>
                        <div className="roomtype-fields-grid">
                            <label className="roomtype-field">Room Number<input type="number" min="1" value={roomNumber} onChange={(event) => { setRoomNumber(event.target.value); setSaved(false); }} placeholder="e.g. 405" required /></label>
                            <label className="roomtype-field">Floor<input value={floor} onChange={(event) => { setFloor(event.target.value); setSaved(false); }} placeholder="e.g. 4th Floor" required /></label>
                            <label className="roomtype-field">Room Type<select value={roomType} onChange={(event) => { setRoomType(event.target.value); setSaved(false); }} required><option value="" disabled>Select Type</option>{roomTypes.map((item) => <option key={item.id}>{item.name}</option>)}</select></label>
                        </div>

                        <div className="roomtype-status-price-row">
                            <fieldset className="roomtype-status-field">
                                <legend>Status</legend>
                                <div className="roomtype-status-options">
                                    {['Available', 'Occupied', 'Maintenance'].map((option) => (
                                        <label className={`roomtype-status-option ${option.toLowerCase()} ${status === option ? 'selected' : ''}`} key={option}>
                                            <input type="radio" name="roomStatus" value={option} checked={status === option} onChange={() => { setStatus(option); setSaved(false); }} />
                                            <span>{option}</span>
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                            <label className="roomtype-field roomtype-price-field">Price Per Night (₱)<span className="roomtype-price-input"><span>₱</span><input type="number" min="0" step="0.01" value={price} onChange={(event) => { setPrice(event.target.value); setSaved(false); }} placeholder="250.00" required /></span></label>
                        </div>

                        <fieldset className="roomtype-amenities">
                            <legend>Amenities</legend>
                            <div className="roomtype-amenity-grid">
                                {amenityOptions.map((amenity) => <label key={amenity.label}><input type="checkbox" defaultChecked={amenity.checked} /><span>{amenity.label}</span></label>)}
                            </div>
                        </fieldset>

                        <label className="roomtype-field roomtype-description-field">Room Description<textarea value={description} onChange={(event) => { setDescription(event.target.value); setSaved(false); }} placeholder="Enter any additional details about the room..." rows="4" /></label>
                        {saved && <p className="roomtype-saved-message" role="status">Room details saved.</p>}
                        {error && <p role="alert">{error}</p>}
                    </form>
                </section>

                <aside className="roomtype-side-content">
                    <section className="roomtype-preview-card" aria-label="Room preview">
                        <span className="roomtype-preview-orb" aria-hidden="true" />
                        <span className="roomtype-preview-label">Room Preview</span>
                        <h3>Room {roomNumber || '---'}</h3>
                        <p>{roomType || 'Select a room type'} <span>•</span> {floor || 'Select a floor'}</p>
                        <div className="roomtype-preview-meta"><span>Base Price<strong>₱{Number(price || 0).toFixed(2)}</strong></span><span>Status<strong className={`roomtype-preview-status ${status.toLowerCase()}`}>{status}</strong></span></div>
                    </section>

                    <section className="roomtype-image-panel">
                        <label className="roomtype-dropzone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); updateImages(event.dataTransfer.files); }}>
                            <input type="file" accept="image/*" multiple onChange={(event) => updateImages(event.target.files)} />
                            <span className="roomtype-camera-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h3l2-2h6l2 2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3"/></svg></span>
                            <strong>Upload Room Images</strong>
                            <span>{images.length ? `${images.length} image${images.length === 1 ? '' : 's'} selected` : 'Drag and drop or click to browse files'}</span>
                            <b>Browse Files</b>
                        </label>
                    </section>
                </aside>
            </div>
        </main>
    );
}

export default AddRoom;

