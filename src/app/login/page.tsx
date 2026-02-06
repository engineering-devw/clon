'use client'
import { useState } from 'react'
import { login } from './actions'
import { toast } from 'sonner'
import { Loader2, ShieldCheck, Terminal } from 'lucide-react'

export default function LoginPage() {
  const [isPending, setIsPending] = useState(false)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsPending(true)
    
    const formData = new FormData(event.currentTarget)
    const result = await login(formData)

    if (result?.error) {
      toast.error(result.error)
      setIsPending(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      {/* Decoración de fondo industrial (Grid) */}
      <div className="absolute inset-0 z-0 opacity-10" 
           style={{ backgroundImage: 'linear-gradient(#1e293b 1px, transparent 1px), linear-gradient(90deg, #1e293b 1px, transparent 1px)', backgroundSize: '40px 40px' }} 
      />

      <div className="w-full max-w-md z-10">
        <div className="border border-slate-800 bg-slate-900/50 backdrop-blur-md p-8">
          
          {/* Header del Login */}
          <div className="flex items-center gap-3 mb-8 border-b border-slate-800 pb-6">
            <div className="bg-green-600 p-2">
              <ShieldCheck className="text-slate-950" size={24} />
            </div>
            <div>
              <h1 className="text-xl font-mono font-bold tracking-tighter text-slate-100">
                AUTH_GATEWAY_v1.0
              </h1>
              <p className="text-xs font-mono text-slate-500">INGRESE CREDENCIALES DE ACCESO</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-mono text-green-500 uppercase tracking-widest">
                Usuario / Email
              </label>
              <input
                name="email"
                type="email"
                required
                placeholder="ADMIN@OPTICA.SYS"
                className="w-full bg-slate-950 border border-slate-800 p-3 font-mono text-sm text-slate-200 focus:border-green-600 focus:outline-none transition-colors placeholder:text-slate-700"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono text-green-500 uppercase tracking-widest">
                Clave de Seguridad
              </label>
              <input
                name="password"
                type="password"
                required
                placeholder="********"
                className="w-full bg-slate-950 border border-slate-800 p-3 font-mono text-sm text-slate-200 focus:border-green-600 focus:outline-none transition-colors placeholder:text-slate-700"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full bg-green-600 hover:bg-green-500 text-slate-950 font-mono font-bold py-3 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending ? (
                <>
                  <Loader2 className="animate-spin" size={18} />
                  VALIDANDO...
                </>
              ) : (
                <>
                  <Terminal size={18} />
                  EJECUTAR_ACCESO
                </>
              )}
            </button>
          </form>

          {/* Footer del Login */}
          <div className="mt-8 pt-4 border-t border-slate-800 flex justify-between items-center text-[10px] font-mono text-slate-600">
            <span>SECURE_ENCRYPTION: AES-256</span>
            <span>STATUS: ONLINE</span>
          </div>
        </div>
        
        {/* Aviso de seguridad inferior */}
        <p className="text-center mt-4 text-[10px] font-mono text-slate-700 uppercase tracking-widest">
          El acceso no autorizado está estrictamente monitoreado
        </p>
      </div>
    </div>
  )
}