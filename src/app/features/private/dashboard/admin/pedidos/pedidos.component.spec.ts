import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { PedidosComponent } from './pedidos.component';
import { AdminPedidosService } from './admin-pedidos.service';
import { AdminPedidosExportService } from './admin-pedidos-export.service';
import { PdfPedidoService } from '../../../../../core/services/pdf-pedido.service';
import { PedidoDetalle } from '../../../../../core/services/pedidos.service';

describe('PedidosComponent', () => {
  let component: PedidosComponent;
  let fixture: ComponentFixture<PedidosComponent>;
  let adminPedidosServiceSpy: jasmine.SpyObj<AdminPedidosService>;
  let exportServiceSpy: jasmine.SpyObj<AdminPedidosExportService>;
  let pdfPedidoServiceSpy: jasmine.SpyObj<PdfPedidoService>;

  const pedidosMock: PedidoDetalle[] = [
    {
      id: 1,
      codigo: 'PED-100',
      usuarioId: 2,
      usuarioNombre: 'Carlos Ruiz',
      usuarioEmail: 'carlos@gmail.com',
      fechaPedido: '2026-12-01T12:00:00',
      estado: 'pendiente',
      subtotal: 80,
      envio: 0,
      total: 80,
      direccion: 'Calle 1',
      telefonoContacto: '987654321',
      metodoPago: 'yape',
      detalles: [
        {
          id: 1,
          productoId: 1,
          productoNombre: 'Juguete Perro',
          productoImagenUrl: '',
          cantidad: 2,
          precioUnitario: 40,
          subtotal: 80
        }
      ]
    },
    {
      id: 2,
      codigo: 'PED-200',
      usuarioId: 3,
      usuarioNombre: 'Lucía Díaz',
      usuarioEmail: 'lucia@gmail.com',
      fechaPedido: '2026-12-03T15:00:00',
      estado: 'entregado',
      subtotal: 50,
      envio: 0,
      total: 50,
      direccion: 'Calle 2',
      telefonoContacto: '912345678',
      metodoPago: 'tarjeta',
      detalles: []
    }
  ];

  beforeEach(async () => {
    adminPedidosServiceSpy = jasmine.createSpyObj('AdminPedidosService', [
      'getEstadosDisponibles',
      'obtenerTodosLosPedidos',
      'actualizarEstadoPedido',
      'actualizarFechaEntrega'
    ]);
    adminPedidosServiceSpy.getEstadosDisponibles.and.returnValue([
      'pendiente', 'procesando', 'enviado', 'entregado', 'cancelado'
    ]);
    adminPedidosServiceSpy.obtenerTodosLosPedidos.and.returnValue(of(pedidosMock));

    exportServiceSpy = jasmine.createSpyObj('AdminPedidosExportService', [
      'exportarExcel',
      'exportarPdf'
    ]);
    pdfPedidoServiceSpy = jasmine.createSpyObj('PdfPedidoService', [
      'exportarComprobantePedido'
    ]);

    await TestBed.configureTestingModule({
      imports: [PedidosComponent],
      providers: [
        { provide: AdminPedidosService, useValue: adminPedidosServiceSpy },
        { provide: AdminPedidosExportService, useValue: exportServiceSpy },
        { provide: PdfPedidoService, useValue: pdfPedidoServiceSpy }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PedidosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('debe filtrar pedidos por rango de fechas y delegar exportación Excel/PDF con pedidos filtrados', () => {
    component.fechaDesde = '2026-12-02';
    component.fechaHasta = '2026-12-03';
    component.filtrarPedidos();

    expect(component.pedidosFiltrados.length).toBe(1);
    expect(component.pedidosFiltrados[0].codigo).toBe('PED-200');

    component.exportarExcel();
    expect(exportServiceSpy.exportarExcel).toHaveBeenCalledWith(
      component.pedidosFiltrados,
      jasmine.objectContaining({ fechaDesde: '2026-12-02', fechaHasta: '2026-12-03' })
    );

    component.exportarPdf();
    expect(exportServiceSpy.exportarPdf).toHaveBeenCalledWith(
      component.pedidosFiltrados,
      jasmine.objectContaining({ fechaDesde: '2026-12-02', fechaHasta: '2026-12-03' })
    );
  });
});
