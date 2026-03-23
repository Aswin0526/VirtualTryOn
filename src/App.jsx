import { useState } from 'react'
import { client } from '@gradio/client'
import './App.css'

function App() {
  const [personImage, setPersonImage] = useState(null)
  const [garmentImage, setGarmentImage] = useState(null)
  const [resultImage, setResultImage] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Store actual file objects
  const [personFile, setPersonFile] = useState(null)
  const [garmentFile, setGarmentFile] = useState(null)

  const handleImageUpload = (e, type) => {
    const file = e.target.files[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file')
      return
    }

    const reader = new FileReader()
    reader.onloadend = () => {
      if (type === 'person') {
        setPersonImage(reader.result)
        setPersonFile(file)
      } else {
        setGarmentImage(reader.result)
        setGarmentFile(file)
      }
      setError(null)
    }
    reader.readAsDataURL(file)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.currentTarget.classList.add('dragging')
  }

  const handleDragLeave = (e) => {
    e.currentTarget.classList.remove('dragging')
  }

  const handleDrop = (e, type) => {
    e.preventDefault()
    e.currentTarget.classList.remove('dragging')
    
    const file = e.dataTransfer.files[0]
    if (!file || !file.type.startsWith('image/')) {
      setError('Please drop an image file')
      return
    }

    const reader = new FileReader()
    reader.onloadend = () => {
      if (type === 'person') {
        setPersonImage(reader.result)
        setPersonFile(file)
      } else {
        setGarmentImage(reader.result)
        setGarmentFile(file)
      }
      setError(null)
    }
    reader.readAsDataURL(file)
  }

  const generateTryOn = async () => {
    if (!personFile || !garmentFile) {
      setError('Please upload both a person image and a garment image')
      return
    }

    setLoading(true)
    setError(null)

    try {
      // Initialize the Gradio client
      const app = await client("franciszzj/Leffa")

      // Process both files
      const personFile = await processImage(personImage, 'person.jpg')
      const garmentFile = await processImage(garmentImage, 'garment.jpg')

      // Make the prediction using Gradio client
      const result = await app.predict("/leffa_predict_vt", [
        personFile,           // src_image
        garmentFile,         // ref_image
        false,               // ref_acceleration
        30,                  // step
        2.5,                // scale
        42,                 // seed
        "viton_hd",        // vt_model_type
        "upper_body",      // vt_garment_type
        false,             // vt_repaint
      ])

      console.log('Raw API result:', result)

      // Check if we have data
      if (!result.data || !result.data[0]) {
        throw new Error('No data received from API')
      }

      // Get the first result
      const imageResult = result.data[0]

      // Handle different types of responses
      let finalImageUrl
      if (typeof imageResult === 'string') {
        if (imageResult.startsWith('data:') || imageResult.startsWith('blob:') || imageResult.startsWith('http')) {
          finalImageUrl = imageResult
        } else {
          finalImageUrl = `data:image/jpeg;base64,${imageResult}`
        }
      } else if (imageResult && typeof imageResult === 'object' && 'url' in imageResult) {
        finalImageUrl = imageResult.url
      } else if (imageResult instanceof Blob || imageResult instanceof File) {
        finalImageUrl = URL.createObjectURL(imageResult)
      } else if (imageResult.buffer || imageResult instanceof ArrayBuffer) {
        const blob = new Blob([imageResult], { type: 'image/jpeg' })
        finalImageUrl = URL.createObjectURL(blob)
      } else {
        throw new Error(`Unhandled result format: ${typeof imageResult}`)
      }

      setResultImage(finalImageUrl)
    } catch (err) {
      console.error('Error in virtual try-on:', err)
      setError(err.message || 'Failed to generate try-on image. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Helper function to process images
  const processImage = async (image, filename) => {
    if (image.startsWith('data:')) {
      // It's a base64 string
      return await base64ToFile(image, filename)
    } else {
      // It's a file path, fetch it and convert to File
      const response = await fetch(image)
      const blob = await response.blob()
      return new File([blob], filename, { type: blob.type })
    }
  }

  // Helper function to convert base64 to File
  const base64ToFile = async (base64String, filename) => {
    // Remove the data URL prefix if it exists
    const base64WithoutPrefix = base64String.includes('base64,') 
      ? base64String.split('base64,')[1] 
      : base64String

    // Convert base64 to blob
    const byteString = atob(base64WithoutPrefix)
    const ab = new ArrayBuffer(byteString.length)
    const ia = new Uint8Array(ab)
    
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i)
    }

    const blob = new Blob([ab], { type: 'image/jpeg' })
    return new File([blob], filename, { type: 'image/jpeg' })
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container">
          <a href="/" className="logo">Virtual Try-On</a>
        </div>
      </header>

      <main className="main-content">
        <div className="container">
          <div className="try-on-section">
            <h1>Virtual Try-On Experience</h1>
            <p>Upload your photo and a garment to see how it looks on you!</p>

            <div className="image-upload-container">
              <div 
                className="upload-box"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, 'person')}
              >
                <h3>Upload Your Photo</h3>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'person')}
                />
                {personImage && (
                  <img src={personImage} alt="Person" className="preview-image" />
                )}
              </div>

              <div 
                className="upload-box"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, 'garment')}
              >
                <h3>Upload Garment</h3>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'garment')}
                />
                {garmentImage && (
                  <img src={garmentImage} alt="Garment" className="preview-image" />
                )}
              </div>
            </div>

            {error && (
              <div className="error-message">
                {error}
              </div>
            )}

            <button 
              onClick={generateTryOn}
              disabled={!personImage || !garmentImage || loading}
            >
              Generate Try-On
            </button>

            {loading && (
              <div className="loading-overlay">
                <div className="loading-spinner" />
                <p className="loading-text">Generating your try-on image...</p>
              </div>
            )}

            {resultImage && !loading && (
              <div className="result-section fade-in">
                <h2>Result</h2>
                <img src={resultImage} alt="Try-on Result" className="result-image" />
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
