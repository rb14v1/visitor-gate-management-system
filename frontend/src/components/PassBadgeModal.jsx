import { Printer, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatDateTime, isOverstay } from '../api';
import StatusBadge from './StatusBadge';

export default function PassBadgeModal({ passItem, onClose }) {
  if (!passItem) return null;

  const visitor = passItem.visitor_snapshot || {};
  const qrPayload = JSON.stringify({
    pass_code: passItem.pass_code,
    token: passItem.qr_token,
    visitor: visitor.full_name,
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="card-header no-print">
          <h3>Digital Visitor Gate Pass</h3>
          <button className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="pass-card printable-pass">
          <div className="pass-top">
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#2563eb', letterSpacing: '0.06em' }}>
                GATEFLOW VISITOR PASS
              </div>
              <h2 style={{ margin: '4px 0 6px', fontSize: 20 }}>{visitor.full_name}</h2>
              <div style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>
                {visitor.company || 'Independent'} • {visitor.phone}
              </div>
              <StatusBadge status={passItem.status} overstay={isOverstay(passItem)} />
            </div>
            <div style={{ background: '#fff', padding: 8, borderRadius: 10, border: '1px solid #e2e8f0' }}>
              <QRCodeSVG value={qrPayload} size={94} />
            </div>
          </div>

          <div className="pass-meta-grid">
            <div>
              <small>Pass Code</small>
              <strong className="mono">{passItem.pass_code}</strong>
            </div>
            <div>
              <small>Badge #</small>
              <strong className="mono">{passItem.badge_number || 'Assign at gate'}</strong>
            </div>
            <div>
              <small>Host & Dept</small>
              <strong>{passItem.host_name}</strong>
              <div style={{ color: '#64748b', fontSize: 12 }}>{passItem.host_department}</div>
            </div>
            <div>
              <small>Gate & Category</small>
              <strong>{passItem.gate_name}</strong>
              <div style={{ color: '#64748b', fontSize: 12 }}>{passItem.category}</div>
            </div>
            <div>
              <small>Expected / Valid Until</small>
              <div>{formatDateTime(passItem.expected_at)}</div>
              <div style={{ color: '#64748b', fontSize: 12 }}>Until {formatDateTime(passItem.valid_until)}</div>
            </div>
            <div>
              <small>ID / Vehicle</small>
              <div>
                {visitor.id_type}: {visitor.id_number || 'Pending'}
              </div>
              <div style={{ color: '#64748b', fontSize: 12 }}>
                Vehicle: {visitor.vehicle_number || 'None'}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #e2e8f0', fontSize: 13 }}>
            <strong style={{ display: 'block', fontSize: 11, color: '#64748b', textTransform: 'uppercase' }}>
              Purpose & Belongings
            </strong>
            <div>{passItem.purpose}</div>
            {passItem.belongings && (
              <div style={{ color: '#64748b', marginTop: 4 }}>Items: {passItem.belongings}</div>
            )}
          </div>
        </div>

        <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
          <button className="btn btn-outline" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={15} /> Print Gate Badge
          </button>
        </div>
      </div>
    </div>
  );
}
