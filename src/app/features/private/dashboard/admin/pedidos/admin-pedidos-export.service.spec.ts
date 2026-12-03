import { TestBed } from '@angular/core/testing';
import * as XLSX from 'xlsx';
import { AdminPedidosExportService } from './admin-pedidos-export.service';
import { NotificacionService } from '../../../../../core/services/notificacion.service';
import { PedidoDetalle } from '../../../../../core/services/pedidos.service';

describe('AdminPedidosExportService', () => {
  let service: AdminPedidosExportService;
  let notificacionSpy: jasmine.SpyObj<NotificacionService>;

  const pedidosMock: PedidoDetalle[] = [
    {
      id: 1,
      codigo: 'PED-001',
      usuarioId: 10,
      usuarioNombre: 'Ana Gómez',
      usuarioEmail: 'ana@gmail.com',
      fechaPedido: '2026-12-01T10:30:00',
      estado: 'entregado',
      subtotal: 100,
      envio: 10,
      total: 110,
      direccion: 'Av. Principal 123',
      ciudad: 'Lima',
      telefonoContacto: '999888777',
      metodoPago: 'yape',
      fechaEntrega: '2026-12-02',
      detalles: [
        {
          id: 101,
          productoId: 5,
          productoNombre: 'Croquetas Premium',
          productoImagenUrl: '',
          cantidad: 2,
          precioUnitario: 50,
          subtotal: 100
        }
      ]
    }
  ];

  beforeEach(() => {
    notificacionSpy = jasmine.createSpyObj('NotificacionService', [
      'mostrarAdvertencia',
      'mostrarExito'
    ]);

    TestBed.configureTestingModule({
      providers: [
        AdminPedidosExportService,
        { provide: NotificacionService, useValue: notificacionSpy }
      ]
    });

    service = TestBed.inject(AdminPedidosExportService);
  });

  it('no debe exportar Excel ni PDF si la lista de pedidos está vacía', () => {
    expect(service.exportarExcel([])).toBeFalse();
    expect(service.exportarPdf([])).toBeFalse();
    expect(notificacionSpy.mostrarAdvertencia).toHaveBeenCalledTimes(2);
  });

  it('debe construir workbook Excel con hojas Resumen Pedidos y Detalle Productos y totales correctos', () => {
    const workbook = service.construirWorkbookExcel(pedidosMock);

    expect(workbook.SheetNames).toEqual(['Resumen Pedidos', 'Detalle Productos']);

    const resumenRows = XLSX.utils.sheet_to_json<Record<string, any>>(workbook.Sheets['Resumen Pedidos']);
    expect(resumenRows.length).toBe(2); // 1 pedido + fila TOTALES
    expect(resumenRows[0]['Código']).toBe('PED-001');
    expect(resumenRows[0]['Cliente']).toBe('Ana Gómez');
    expect(resumenRows[1]['Código']).toBe('TOTALES');
    expect(resumenRows[1]['Total (S/)']).toBe(110);

    const detalleRows = XLSX.utils.sheet_to_json<Record<string, any>>(workbook.Sheets['Detalle Productos']);
    expect(detalleRows.length).toBe(1);
    expect(detalleRows[0]['Producto']).toBe('Croquetas Premium');
    expect(detalleRows[0]['Cantidad']).toBe(2);
  });

  it('debe generar documento PDF sin errores con campos opcionales faltantes', () => {
    const pedidoIncompleto: PedidoDetalle = {
      ...pedidosMock[0],
      usuarioNombre: undefined,
      usuarioEmail: undefined,
      fechaEntrega: undefined
    };

    const doc = service.construirDocumentoPdf([pedidoIncompleto], {
      estado: 'entregado',
      fechaDesde: '2026-12-01'
    });

    expect(doc).toBeTruthy();
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });
});
