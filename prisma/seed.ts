import { PrismaClient, AccountStatus, RideStatus, VehicleStatus, FoodOrderStatus, BookStatus, BookOrderStatus, PaymentMethod, WalletOwnerType, TransactionType, LocationActivity, AlertSeverity } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  await prisma.walletTransaction.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.rentalBooking.deleteMany();
  await prisma.bookOrder.deleteMany();
  await prisma.book.deleteMany();
  await prisma.foodOrder.deleteMany();
  await prisma.ride.deleteMany();
  await prisma.driverLocation.deleteMany();
  await prisma.rentalVehicle.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.user.deleteMany();
  await prisma.driver.deleteMany();
  await prisma.admin.deleteMany();

  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD ?? 'KalkiAdmin@123', 10);
  await prisma.admin.create({
    data: {
      email: process.env.ADMIN_EMAIL ?? 'admin@kalki.local',
      passwordHash,
      name: 'Debit',
    },
  });

  const customerNames = [
    'Aarya Bajracharya',
    'Sita Sharma',
    'Roman Shrestha',
    'Nabin Karki',
    'Pooja Adhikari',
    'Bikash Tamang',
    'Anisha Gurung',
    'Hari Prasad',
    'Maya Magar',
    'Suman Rai',
    'Kiran Shrestha',
    'Laxmi Poudel',
    'Ramesh Thapa',
    'Sunita KC',
    'Dipesh Maharjan',
    'Sabina Lama',
    'Prakash Rana',
    'Binita Joshi',
    'Gopal Acharya',
    'Manisha Bista',
    'Santosh Neupane',
    'Rita Dahal',
    'Yogesh Bhattarai',
    'Anju Khadka',
    'Deepak Basnet',
    'Sarita Dhungana',
    'Milan Shakya',
    'Kabita Giri',
    'Ujjwal Pandey',
    'Nisha Maharjan',
    'Roshan KC',
  ];

  const statuses: AccountStatus[] = [
    AccountStatus.ACTIVE,
    AccountStatus.INACTIVE,
    AccountStatus.SUSPENDED,
  ];

  const users = await Promise.all(
    customerNames.map((name, i) =>
      prisma.user.create({
        data: {
          publicId: String(156415 + i),
          name,
          phone: `984000${String(i).padStart(4, '0')}`,
          email: `${name.toLowerCase().replace(/\s+/g, '.')}@mail.np`,
          status: statuses[i % 3],
        },
      }),
    ),
  );

  const driverSeed = [
    { name: 'Roman Shrestha', vehicleType: 'Car', publicId: '290900' },
    { name: 'Aarya Bajracharya', vehicleType: 'Car', publicId: '156415' },
    { name: 'Bikash Tamang', vehicleType: 'Bike', publicId: '290901' },
    { name: 'Suman Rai', vehicleType: 'Car', publicId: '290902' },
    { name: 'Hari Prasad', vehicleType: 'Van', publicId: '290903' },
    { name: 'Nabin Karki', vehicleType: 'Bike', publicId: '290904' },
    { name: 'Kiran Shrestha', vehicleType: 'Car', publicId: '290905' },
    { name: 'Ramesh Thapa', vehicleType: 'Microbus', publicId: '290906' },
  ];

  const drivers = await Promise.all(
    driverSeed.map((d, i) =>
      prisma.driver.create({
        data: {
          publicId: d.publicId,
          name: d.name,
          phone: `985000${String(i).padStart(4, '0')}`,
          vehicleType: d.vehicleType,
          status: statuses[i % 3],
          avatarUrl: null,
        },
      }),
    ),
  );

  const ktmPoints = [
    { label: 'Ghattekulo', lat: 27.7089, lng: 85.326 },
    { label: 'Anamnagar', lat: 27.7015, lng: 85.327 },
    { label: 'Sinamangal', lat: 27.6954, lng: 85.355 },
    { label: 'Thapathali', lat: 27.69, lng: 85.321 },
    { label: 'New Baneshwor', lat: 27.689, lng: 85.335 },
    { label: 'Kalanki', lat: 27.693, lng: 85.281 },
    { label: 'Balaju', lat: 27.735, lng: 85.304 },
    { label: 'Koteshwor', lat: 27.678, lng: 85.349 },
  ];

  const activities: LocationActivity[] = [
    LocationActivity.IDLE,
    LocationActivity.ACTIVE_RIDE,
    LocationActivity.FOOD_DELIVERY,
  ];

  await Promise.all(
    drivers.map((driver, i) =>
      prisma.driverLocation.create({
        data: {
          driverId: driver.id,
          lat: ktmPoints[i].lat,
          lng: ktmPoints[i].lng,
          label: ktmPoints[i].label,
          activity: activities[i % 3],
        },
      }),
    ),
  );

  const rideStatuses: RideStatus[] = [
    RideStatus.COMPLETED,
    RideStatus.IN_PROGRESS,
    RideStatus.SCHEDULED,
    RideStatus.CANCELLED,
  ];
  const routes = [
    ['Thapathali', 'New Baneshwor'],
    ['Kalanki', 'Balaju'],
    ['Ghattekulo', 'Sinamangal'],
    ['Anamnagar', 'Koteshwor'],
    ['New Baneshwor', 'Thapathali'],
  ];

  const now = new Date();
  for (let i = 0; i < 40; i++) {
    const status = rideStatuses[i % 4];
    const hoursAgo = i % 24;
    const startedAt = new Date(now.getTime() - hoursAgo * 60 * 60 * 1000);
    await prisma.ride.create({
      data: {
        publicId: `R-${1000 + i}`,
        riderId: users[i % users.length].id,
        driverId: drivers[i % drivers.length].id,
        pickup: routes[i % routes.length][0],
        dropoff: routes[i % routes.length][1],
        fareCents: 25000 + (i % 8) * 5000,
        status,
        startedAt: status === RideStatus.SCHEDULED ? null : startedAt,
        endedAt: status === RideStatus.COMPLETED ? new Date(startedAt.getTime() + 25 * 60 * 1000) : null,
        createdAt: startedAt,
      },
    });
  }

  const vehicles = [
    { publicId: 'C-1234', name: 'Toyota Hiace', type: 'Microbus', ownerName: 'Sita Sharma', reg: 'Ba 2 Pa 4490', rate: 450000, status: VehicleStatus.AVAILABLE },
    { publicId: 'B-4567', name: 'Suzuki Alto', type: 'Car', ownerName: 'Roman Shrestha', reg: 'Ba 1 Pa 2201', rate: 180000, status: VehicleStatus.RENTED },
    { publicId: 'C-8890', name: 'Hyundai Creta', type: 'SUV', ownerName: 'Hari Prasad', reg: 'Ba 9 Pa 1188', rate: 320000, status: VehicleStatus.AVAILABLE },
    { publicId: 'V-3311', name: 'Mahindra Bolero', type: 'SUV', ownerName: 'Ramesh Thapa', reg: 'Ba 4 Pa 7766', rate: 280000, status: VehicleStatus.MAINTENANCE },
    { publicId: 'M-1022', name: 'Toyota Hiace', type: 'Microbus', ownerName: 'Suman Rai', reg: 'Ba 3 Pa 9901', rate: 420000, status: VehicleStatus.RENTED },
    { publicId: 'B-7788', name: 'Honda Shine', type: 'Bike', ownerName: 'Bikash Tamang', reg: 'Ba 8 Pa 3344', rate: 45000, status: VehicleStatus.AVAILABLE },
    { publicId: 'C-5501', name: 'Kia Sonet', type: 'SUV', ownerName: 'Nabin Karki', reg: 'Ba 5 Pa 2211', rate: 300000, status: VehicleStatus.UNAVAILABLE },
    { publicId: 'V-4402', name: 'Nissan Magnite', type: 'SUV', ownerName: 'Kiran Shrestha', reg: 'Ba 6 Pa 6677', rate: 290000, status: VehicleStatus.AVAILABLE },
  ];

  const createdVehicles = await Promise.all(
    vehicles.map((v, i) =>
      prisma.rentalVehicle.create({
        data: {
          publicId: v.publicId,
          name: v.name,
          type: v.type,
          ownerName: v.ownerName,
          ownerId: drivers[i % drivers.length].id,
          regNumber: v.reg,
          rateCents: v.rate,
          status: v.status,
        },
      }),
    ),
  );

  await prisma.rentalBooking.create({
    data: {
      vehicleId: createdVehicles[1].id,
      renterName: 'Aarya Bajracharya',
      fareCents: 180000,
      startedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
    },
  });

  const restaurants = await Promise.all(
    [
      { name: 'Bajeko Sekuwa', location: 'Thapathali', menu: 42, status: AccountStatus.ACTIVE },
      { name: 'Bhojan Griha', location: 'Dilli Bazaar', menu: 28, status: AccountStatus.ACTIVE },
      { name: 'Fire and Ice Pizzeria', location: 'Thamel', menu: 35, status: AccountStatus.ACTIVE },
      { name: 'OR2K', location: 'Thamel', menu: 22, status: AccountStatus.INACTIVE },
      { name: 'Krishnarpan', location: 'Durbarmarg', menu: 18, status: AccountStatus.ACTIVE },
      { name: 'Third Eye', location: 'Thamel', menu: 30, status: AccountStatus.SUSPENDED },
      { name: 'Kaiser Cafe', location: 'Garden of Dreams', menu: 24, status: AccountStatus.ACTIVE },
      { name: 'Yangling', location: 'Thamel', menu: 40, status: AccountStatus.ACTIVE },
    ].map((r) =>
      prisma.restaurant.create({
        data: {
          name: r.name,
          location: r.location,
          menuItemCount: r.menu,
          status: r.status,
          joinedAt: new Date(now.getTime() - Math.floor(Math.random() * 400) * 24 * 60 * 60 * 1000),
        },
      }),
    ),
  );

  const payments: PaymentMethod[] = [PaymentMethod.CASH, PaymentMethod.WALLET, PaymentMethod.ONLINE, PaymentMethod.CARD];

  const books = await Promise.all(
    [
      { publicId: 'B-1001', title: 'Palpasa Cafe', author: 'Narayan Wagle', category: 'Fiction', price: 65000, stock: 24, status: BookStatus.AVAILABLE },
      { publicId: 'B-1002', title: 'Karnali Blues', author: 'Buddhisagar', category: 'Fiction', price: 72000, stock: 18, status: BookStatus.AVAILABLE },
      { publicId: 'B-1003', title: 'Seto Dharti', author: 'Amar Neupane', category: 'Fiction', price: 58000, stock: 12, status: BookStatus.AVAILABLE },
      { publicId: 'B-1004', title: 'Jiwan Kada Ki Phool', author: 'Jhamak Ghimire', category: 'Biography', price: 54000, stock: 0, status: BookStatus.OUT_OF_STOCK },
      { publicId: 'B-1005', title: 'Muna Madan', author: 'Laxmi Prasad Devkota', category: 'Poetry', price: 25000, stock: 40, status: BookStatus.AVAILABLE },
      { publicId: 'B-1006', title: 'Nepal: A History', author: 'John Whelpton', category: 'History', price: 98000, stock: 7, status: BookStatus.AVAILABLE },
      { publicId: 'B-1007', title: 'The God of Small Things', author: 'Arundhati Roy', category: 'Fiction', price: 89000, stock: 9, status: BookStatus.AVAILABLE },
      { publicId: 'B-1008', title: 'Grade 10 Science', author: 'CDC Nepal', category: 'Education', price: 45000, stock: 55, status: BookStatus.AVAILABLE },
      { publicId: 'B-1009', title: "Harry Potter and the Philosopher's Stone", author: 'J.K. Rowling', category: "Children's", price: 120000, stock: 15, status: BookStatus.AVAILABLE },
      { publicId: 'B-1010', title: 'Sapiens', author: 'Yuval Noah Harari', category: 'Non-fiction', price: 135000, stock: 6, status: BookStatus.AVAILABLE },
      { publicId: 'B-1011', title: 'Madan Puraskar Stories', author: 'Various', category: 'Fiction', price: 40000, stock: 0, status: BookStatus.INACTIVE },
      { publicId: 'B-1012', title: 'Python for Beginners', author: 'Kiran Sharma', category: 'Technology', price: 85000, stock: 11, status: BookStatus.AVAILABLE },
    ].map((b) =>
      prisma.book.create({
        data: {
          publicId: b.publicId,
          title: b.title,
          author: b.author,
          category: b.category,
          priceCents: b.price,
          stock: b.stock,
          status: b.status,
        },
      }),
    ),
  );

  const bookOrderStatuses: BookOrderStatus[] = [
    BookOrderStatus.DELIVERED,
    BookOrderStatus.IN_PROGRESS,
    BookOrderStatus.CANCELLED,
  ];

  for (let i = 0; i < 18; i++) {
    const book = books[i % books.length];
    const quantity = 1 + (i % 3);
    const createdAt = new Date(now.getTime() - (i % 16) * 60 * 60 * 1000);
    await prisma.bookOrder.create({
      data: {
        publicId: `BO-${1234 + i}`,
        customerId: users[i % users.length].id,
        bookId: book.id,
        driverId: drivers[i % drivers.length].id,
        quantity,
        totalCents: book.priceCents * quantity,
        paymentMethod: payments[i % payments.length],
        status: bookOrderStatuses[i % 3],
        createdAt,
      },
    });
  }

  const orderStatuses: FoodOrderStatus[] = [
    FoodOrderStatus.DELIVERED,
    FoodOrderStatus.IN_PROGRESS,
    FoodOrderStatus.CANCELLED,
  ];

  for (let i = 0; i < 36; i++) {
    const createdAt = new Date(now.getTime() - (i % 20) * 60 * 60 * 1000);
    await prisma.foodOrder.create({
      data: {
        publicId: `C-${1234 + i}`,
        customerId: users[i % users.length].id,
        restaurantId: restaurants[i % restaurants.length].id,
        driverId: drivers[i % drivers.length].id,
        itemCount: 1 + (i % 5),
        totalCents: 45000 + (i % 10) * 12000,
        paymentMethod: payments[i % payments.length],
        status: orderStatuses[i % 3],
        createdAt,
      },
    });
  }

  for (const user of users.slice(0, 10)) {
    const wallet = await prisma.wallet.create({
      data: {
        ownerType: WalletOwnerType.USER,
        userId: user.id,
        balanceCents: 500000 + Math.floor(Math.random() * 200000),
      },
    });
    await prisma.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: TransactionType.CREDIT,
        amountCents: 200000,
        reference: `TOPUP-${user.publicId}`,
      },
    });
  }

  for (const driver of drivers) {
    const wallet = await prisma.wallet.create({
      data: {
        ownerType: WalletOwnerType.DRIVER,
        driverId: driver.id,
        balanceCents: 800000,
      },
    });
    await prisma.walletTransaction.createMany({
      data: [
        { walletId: wallet.id, type: TransactionType.CREDIT, amountCents: 50000, reference: `RIDE-PAYOUT-${driver.publicId}` },
        { walletId: wallet.id, type: TransactionType.DEBIT, amountCents: 15000, reference: `COMMISSION-${driver.publicId}` },
      ],
    });
  }

  for (const restaurant of restaurants) {
    const wallet = await prisma.wallet.create({
      data: {
        ownerType: WalletOwnerType.RESTAURANT,
        restaurantId: restaurant.id,
        balanceCents: 1200000,
      },
    });
    await prisma.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: TransactionType.CREDIT,
        amountCents: 85000,
        reference: `ORDER-SETTLE-${restaurant.name.slice(0, 6).toUpperCase()}`,
      },
    });
  }

  await prisma.alert.createMany({
    data: [
      { message: 'Payment gateway timeout - #12345', severity: AlertSeverity.ERROR, createdAt: new Date(now.getTime() - 2 * 60 * 1000) },
      { message: 'Driver GPS stale near Kalanki - #290904', severity: AlertSeverity.WARNING, createdAt: new Date(now.getTime() - 8 * 60 * 1000) },
      { message: 'High cancellation rate in Thamel - last 30 min', severity: AlertSeverity.WARNING, createdAt: new Date(now.getTime() - 15 * 60 * 1000) },
      { message: 'Restaurant Third Eye suspended for SLA breach', severity: AlertSeverity.INFO, createdAt: new Date(now.getTime() - 40 * 60 * 1000) },
      { message: 'Redis reconnect succeeded', severity: AlertSeverity.INFO, createdAt: new Date(now.getTime() - 55 * 60 * 1000) },
    ],
  });

  await prisma.subscription.createMany({
    data: [
      { planName: 'Kalki Plus', active: true },
      { planName: 'Kalki Plus', active: true },
      { planName: 'Family', active: true },
      { planName: 'Student', active: false },
    ],
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
